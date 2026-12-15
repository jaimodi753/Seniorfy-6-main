
import { initializeApp } from
    "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import { getAuth, onAuthStateChanged } from
    "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    getFirestore,
    collection,
    query,
    where,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    serverTimestamp,
    onSnapshot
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

const searchInput = document.getElementById("studentSearch");
const results = document.getElementById("studentResults");
const status = document.getElementById("connectionStatus");

const followerCount = document.getElementById("followerCount");
const followingCount = document.getElementById("followingCount");

const tabs = document.querySelectorAll("[data-tab]");

// Variables

let currentUser = null;
let students = [];
let incoming = [];
let outgoing = [];
let listeners = [];
let approved = false;
let version = 0;
let ready = [false, false, false];
let currentTab = "discover";

const gradeNames = {
    8: "8th Grade",
    9: "Freshman",
    10: "Sophomore",
    11: "Junior",
    12: "Senior"
};

// Connection references

function connectionReference(sender, recipient) {
    return doc(
        db,
        "connections",
        sender + "_" + recipient
    );
}

// Follow request

async function followStudent(studentId) {
    await setDoc(
        connectionReference(currentUser.uid, studentId),
        {
            senderId: currentUser.uid,
            recipientId: studentId,
            status: "pending",
            createdAt: serverTimestamp()
        }
    );
}

// Accept request

async function acceptStudent(studentId) {
    await updateDoc(
        connectionReference(studentId, currentUser.uid),
        {
            status: "accepted"
        }
    );
}

// Remove connection

async function removeConnection(connectionId) {
    await deleteDoc(
        doc(db, "connections", connectionId)
    );
}

// Create button

function createButton(label, action) {
    const button = document.createElement("button");

    button.type = "button";
    button.className = "follow-button";
    button.textContent = label;

    button.addEventListener("click", async function() {
        button.disabled = true;

        try {
            await action();

        } catch (error) {
            console.error(error);

            status.textContent =
                "Unable to complete this action.";

        } finally {
            button.disabled = false;
        }
    });

    return button;
}

// Create student card

function createStudentCard(student) {
    const card = document.createElement("div");
    card.className = "student-card";

    const avatar = document.createElement("div");
    avatar.className = "student-avatar";

    avatar.textContent =
        (student.username || "Student")
            .charAt(0)
            .toUpperCase();

    const information = document.createElement("div");
    information.className = "student-info";

    const username = document.createElement("h3");

    username.textContent =
        "@" + (student.username || "student");

    const description = document.createElement("p");

    description.textContent =
        gradeNames[student.grade] || "Student";

    if (student.mentor === true) {
        description.textContent += " · Mentor";
    }

    information.append(username, description);

    const actions = document.createElement("div");
    actions.className = "connection-actions";

    const outgoingConnection = outgoing.find(
        connection => connection.recipientId === student.id
    );

    const incomingConnection = incoming.find(
        connection => connection.senderId === student.id
    );

    // Incoming requests

    if (
        currentTab === "requests" &&
        incomingConnection?.status === "pending"
    ) {
        actions.append(
            createButton("Accept", () =>
                acceptStudent(student.id)
            )
        );

        actions.append(
            createButton("Decline", () =>
                removeConnection(incomingConnection.id)
            )
        );

    } else {

        // Follow and follow back

        if (!outgoingConnection) {
            const label =
                incomingConnection?.status === "accepted"
                    ? "Follow back"
                    : "Follow";

            actions.append(
                createButton(label, () =>
                    followStudent(student.id)
                )
            );

        } else if (
            outgoingConnection.status === "pending"
        ) {
            actions.append(
                createButton("Requested · Cancel", () =>
                    removeConnection(outgoingConnection.id)
                )
            );

        } else {
            actions.append(
                createButton("Unfollow", () =>
                    removeConnection(outgoingConnection.id)
                )
            );
        }

        // Remove follower

        if (
            currentTab === "followers" &&
            incomingConnection?.status === "accepted"
        ) {
            actions.append(
                createButton("Remove follower", () =>
                    removeConnection(incomingConnection.id)
                )
            );
        }

        // Chat with mutual approved test connections

        if (
            outgoingConnection?.status === "accepted" &&
            incomingConnection?.status === "accepted"
        ) {
            actions.append(
                createButton("Chat", () => {
                    window.location.href =
                        "chat.html?peer=" +
                        encodeURIComponent(student.id);
                })
            );
        }
    }

    card.append(avatar, information, actions);

    return card;
}

// Display students

function render() {
    if (!approved || !currentUser) return;
    if (!ready.every(Boolean)) return;

    // Live following and follower counts

    followingCount.textContent = outgoing.length;

    followerCount.textContent = incoming.filter(
        connection => connection.status === "accepted"
    ).length;

    const search = searchInput.value
        .trim()
        .toLowerCase();

    let filtered = students.filter(
        student => student.id !== currentUser.uid
    );

    // Following tab

    if (currentTab === "following") {
        filtered = filtered.filter(student =>
            outgoing.some(connection =>
                connection.recipientId === student.id
            )
        );
    }

    // Followers tab

    if (currentTab === "followers") {
        filtered = filtered.filter(student =>
            incoming.some(connection =>
                connection.senderId === student.id &&
                connection.status === "accepted"
            )
        );
    }

    // Requests tab

    if (currentTab === "requests") {
        filtered = filtered.filter(student =>
            incoming.some(connection =>
                connection.senderId === student.id &&
                connection.status === "pending"
            )
        );
    }

    filtered = filtered.filter(student =>
        (student.username || "")
            .toLowerCase()
            .includes(search)
    );

    results.replaceChildren();

    if (filtered.length === 0) {
        status.textContent = "No students found.";
        return;
    }

    status.textContent =
        filtered.length + " student(s) found.";

    filtered.forEach(student => {
        results.append(
            createStudentCard(student)
        );
    });
}

// Switch tabs

tabs.forEach(tab => {
    tab.addEventListener("click", function() {
        currentTab = tab.dataset.tab;

        tabs.forEach(item => {
            item.classList.remove("active");
        });

        tab.classList.add("active");

        render();
    });
});

// Search

searchInput.addEventListener("input", render);

// Firebase error handling

function handleError(error) {
    console.error(error);

    approved = false;

    listeners.forEach(stop => stop());
    listeners = [];

    results.replaceChildren();

    searchInput.disabled = true;

    followerCount.textContent = "—";
    followingCount.textContent = "—";

    status.textContent =
        "Connections unavailable. Check Firebase permissions.";
}

// Real-time listener

function watch(dataQuery, assign, index, currentVersion) {
    const stop = onSnapshot(
        dataQuery,

        function(snapshot) {
            if (version !== currentVersion || !approved) return;

            const data = snapshot.docs.map(item => ({
                ...item.data(),
                id: item.id
            }));

            assign(data);

            ready[index] = true;

            render();
        },

        function(error) {
            if (version === currentVersion) {
                handleError(error);
            }
        }
    );

    listeners.push(stop);
}

// Authentication

onAuthStateChanged(auth, async function(user) {
    const currentVersion = ++version;

    listeners.forEach(stop => stop());
    listeners = [];

    currentUser = user;
    approved = false;

    students = [];
    incoming = [];
    outgoing = [];

    ready = [false, false, false];

    results.replaceChildren();

    followerCount.textContent = "0";
    followingCount.textContent = "0";

    searchInput.disabled = true;

    if (!user) {
        status.textContent =
            "Please log in to view your connections.";
        return;
    }

    status.textContent = "Loading connections...";

    try {
        const snapshot = await getDoc(
            doc(db, "profiles", user.uid)
        );

        if (version !== currentVersion) return;

        const profile = snapshot.data();

        if (
            !profile ||
            profile.verified !== true ||
            profile.schoolId !== "pilot_test"
        ) {
            status.textContent =
                "Your account is awaiting community approval.";
            return;
        }

        approved = true;
        searchInput.disabled = false;

        // Load approved profiles

        watch(
            query(
                collection(db, "profiles"),
                where("verified", "==", true),
                where("schoolId", "==", "pilot_test")
            ),
            data => students = data,
            0,
            currentVersion
        );

        // Load following

        watch(
            query(
                collection(db, "connections"),
                where("senderId", "==", user.uid)
            ),
            data => outgoing = data,
            1,
            currentVersion
        );

        // Load followers

        watch(
            query(
                collection(db, "connections"),
                where("recipientId", "==", user.uid)
            ),
            data => incoming = data,
            2,
            currentVersion
        );

    } catch (error) {
        if (version === currentVersion) {
            handleError(error);
        }
    }
});

// Open tab from Account page

const requestedTab = new URLSearchParams(
    window.location.search
).get("tab");

tabs.forEach(tab => {
    if (tab.dataset.tab === requestedTab) {
        tab.click();
    }
});
