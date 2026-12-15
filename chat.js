
import { initializeApp } from
    "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import { getAuth, onAuthStateChanged } from
    "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    doc,
    getDoc,
    query,
    where,
    onSnapshot,
    addDoc,
    serverTimestamp,
    orderBy,
    limit
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCAa9sNufpPw40KwciOHQw8XaQfJoVw98I",
    authDomain: "seniorfy-21c94.firebaseapp.com",
    projectId: "seniorfy-21c94",
    storageBucket: "seniorfy-21c94.firebasestorage.app",
    messagingSenderId: "165295407107",
    appId: "1:165295407107:web:3736599bdd3e23d1128e36"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// HTML elements

const chatPeers = document.getElementById("chatPeers");
const chatHistory = document.getElementById("chatHistory");
const chatTitle = document.getElementById("chatTitle");
const chatStatus = document.getElementById("chatStatus");
const chatForm = document.getElementById("chatForm");
const chatText = document.getElementById("chatText");

// Variables

let currentUser = null;
let selectedPeer = null;
let profiles = [];
let incoming = [];
let outgoing = [];
let peers = [];
let listeners = [];
let messageListener = null;
let accountVersion = 0;
let conversationVersion = 0;
let ready = [false, false, false];
let enabled = false;

// Academic test messages

const messages = [
    "Can we review a class topic?",
    "What study strategies work for you?",
    "Thanks for your help!",
    "Let's ask our teacher.",
    "I need to end this conversation."
];

messages.forEach(message => {
    const option = document.createElement("option");
    option.value = message;
    option.textContent = message;
    chatText.appendChild(option);
});

// Close conversation

function closeConversation() {
    conversationVersion++;

    if (messageListener) {
        messageListener();
        messageListener = null;
    }

    selectedPeer = null;
    chatHistory.replaceChildren();
    chatTitle.textContent = "Select a connection";
    chatForm.hidden = true;
}

// Error handling

function showError(error) {
    console.error(error);

    enabled = false;

    listeners.forEach(stop => stop());
    listeners = [];
    peers = [];

    chatPeers.replaceChildren();
    closeConversation();

    chatStatus.textContent =
        "Chat unavailable. Check your Firebase permissions.";
}

// Message collection

function getMessageCollection(peerId) {
    const ids = [
        currentUser.uid,
        peerId
    ].sort();

    return collection(
        db,
        "testChats",
        ids[0],
        "peers",
        ids[1],
        "messages"
    );
}

// Display conversations

function renderConversations() {
    if (!currentUser || !enabled) return;
    if (!ready.every(Boolean)) return;

    peers = profiles.filter(profile =>

        profile.id !== currentUser.uid &&

        outgoing.some(connection =>
            connection.recipientId === profile.id &&
            connection.status === "accepted"
        ) &&

        incoming.some(connection =>
            connection.senderId === profile.id &&
            connection.status === "accepted"
        )
    );

    if (
        selectedPeer &&
        !peers.some(peer => peer.id === selectedPeer.id)
    ) {
        closeConversation();
    }

    chatPeers.replaceChildren();

    if (peers.length === 0) {
        chatStatus.textContent =
            "No mutual approved test connections yet.";
        return;
    }

    chatStatus.textContent =
        "Select a connection to start a conversation.";

    peers.forEach(peer => {
        const button = document.createElement("button");

        button.type = "button";
        button.className = "chat-peer";

        const avatar = document.createElement("span");
        avatar.className = "chat-avatar";

        avatar.textContent =
            (peer.username || "Student")
                .charAt(0)
                .toUpperCase();

        const username = document.createElement("span");

        username.textContent =
            "@" + (peer.username || "student");

        button.append(avatar, username);

        button.addEventListener("click", function() {
            openConversation(peer);
        });

        chatPeers.appendChild(button);
    });

    const requestedPeer = new URLSearchParams(
        window.location.search
    ).get("peer");

    if (!selectedPeer && requestedPeer) {
        const peer = peers.find(
            item => item.id === requestedPeer
        );

        if (peer) {
            openConversation(peer);
        }
    }
}

// Open conversation

function openConversation(peer) {
    if (!enabled || !currentUser) return;

    if (!peers.some(item => item.id === peer.id)) return;

    closeConversation();

    selectedPeer = peer;

    const version = conversationVersion;

    chatTitle.textContent = "@" + peer.username;
    chatStatus.textContent = "Loading messages...";

    const messageQuery = query(
        getMessageCollection(peer.id),
        orderBy("createdAt", "desc"),
        limit(100)
    );

    messageListener = onSnapshot(
        messageQuery,

        function(snapshot) {
            if (version !== conversationVersion) return;

            chatHistory.replaceChildren();

            const documents = [...snapshot.docs].reverse();

            documents.forEach(item => {
                const data = item.data();

                const bubble = document.createElement("div");

                const isMine =
                    data.senderId === currentUser.uid;

                bubble.className = isMine
                    ? "message mine"
                    : "message received";

                bubble.textContent = data.text;

                chatHistory.appendChild(bubble);
            });

            chatHistory.scrollTop =
                chatHistory.scrollHeight;

            chatForm.hidden = false;

            chatStatus.textContent =
                "Academic test conversation";
        },

        function(error) {
            if (version === conversationVersion) {
                showError(error);
            }
        }
    );
}

// Send message

chatForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    if (!enabled || !currentUser || !selectedPeer) return;

    if (!peers.some(peer => peer.id === selectedPeer.id)) return;

    const text = chatText.value;

    if (!messages.includes(text)) return;

    const sendButton = chatForm.querySelector("button");
    const version = conversationVersion;

    sendButton.disabled = true;

    try {
        await addDoc(
            getMessageCollection(selectedPeer.id),
            {
                senderId: currentUser.uid,
                text: text,
                createdAt: serverTimestamp()
            }
        );

    } catch (error) {
        if (version === conversationVersion) {
            showError(error);
        }

    } finally {
        sendButton.disabled = false;
    }
});

// Real-time Firebase listeners

function listenToData(dataQuery, callback, index, version) {
    const unsubscribe = onSnapshot(
        dataQuery,

        function(snapshot) {
            if (version !== accountVersion || !enabled) return;

            const data = snapshot.docs.map(item => ({
                ...item.data(),
                id: item.id
            }));

            callback(data);

            ready[index] = true;

            renderConversations();
        },

        function(error) {
            if (version === accountVersion) {
                showError(error);
            }
        }
    );

    listeners.push(unsubscribe);
}

// Authentication

onAuthStateChanged(auth, async function(user) {
    const version = ++accountVersion;

    enabled = false;

    listeners.forEach(stop => stop());
    listeners = [];

    closeConversation();

    profiles = [];
    incoming = [];
    outgoing = [];
    peers = [];

    ready = [false, false, false];

    chatPeers.replaceChildren();

    currentUser = user;

    if (!user) {
        chatStatus.textContent =
            "Log in to access your conversations.";
        return;
    }

    chatStatus.textContent = "Loading conversations...";

    try {
        const snapshot = await getDoc(
            doc(db, "profiles", user.uid)
        );

        if (version !== accountVersion) return;

        const profile = snapshot.data();

        // No separate chatTest field required

        if (
            !profile ||
            profile.verified !== true ||
            profile.schoolId !== "pilot_test"
        ) {
            chatStatus.textContent =
                "Your account is awaiting community approval.";
            return;
        }

        enabled = true;

        // Load approved profiles

        listenToData(
            query(
                collection(db, "profiles"),
                where("verified", "==", true),
                where("schoolId", "==", "pilot_test")
            ),
            data => profiles = data,
            0,
            version
        );

        // Load following

        listenToData(
            query(
                collection(db, "connections"),
                where("senderId", "==", user.uid)
            ),
            data => outgoing = data,
            1,
            version
        );

        // Load followers

        listenToData(
            query(
                collection(db, "connections"),
                where("recipientId", "==", user.uid)
            ),
            data => incoming = data,
            2,
            version
        );

    } catch (error) {
        if (version === accountVersion) {
            showError(error);
        }
    }
});
