
// Import Firebase services

import {
    initializeApp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";

import {
    getAuth,
    createUserWithEmailAndPassword,
    signInWithEmailAndPassword,
    updateProfile,
    onAuthStateChanged,
    signOut,
    setPersistence,
    browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
    getFirestore,
    doc,
    getDoc,
    setDoc,
    updateDoc,
    serverTimestamp,
    collection,
    query,
    where,
    onSnapshot
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
    renderSchools
} from "./schools.js";


// Firebase configuration

const firebaseConfig = {

    apiKey: "AIzaSyCAa9sNufpPw40KwciOHQw8XaQfJoVw98I",

    authDomain: "seniorfy-21c94.firebaseapp.com",

    projectId: "seniorfy-21c94",

    storageBucket: "seniorfy-21c94.firebasestorage.app",

    messagingSenderId: "165295407107",

    appId: "1:165295407107:web:3736599bdd3e23d1128e36"

};


// Initialize Firebase

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const db = getFirestore(app);


// Find HTML elements

function get(id) {

    return document.getElementById(id);

}


// Display status messages

function showStatus(message) {

    get("status").textContent = message;

}


// Remember the user's login session

const persistenceReady = setPersistence(

    auth,

    browserLocalPersistence

);


// Application state

let accountBusy = false;

let connectionListeners = [];

let connectionVersion = 0;


// Switch to registration

get("showRegister").addEventListener(
    "click",
    function() {

        get("loginSection").hidden = true;

        get("registerSection").hidden = false;

        showStatus("");

    }
);


// Switch to login

get("showLogin").addEventListener(
    "click",
    function() {

        get("registerSection").hidden = true;

        get("loginSection").hidden = false;

        showStatus("");

    }
);


// Create a new account

get("registerForm").addEventListener(
    "submit",
    async function(event) {

        event.preventDefault();

        if (accountBusy) return;

        accountBusy = true;

        const email =
            get("registerEmail").value.trim();

        const password =
            get("registerPassword").value;

        const username =
            get("registerUsername").value
                .trim()
                .toLowerCase();

        showStatus("Creating your account...");

        try {

            await persistenceReady;

            const credential =
                await createUserWithEmailAndPassword(

                    auth,

                    email,

                    password

                );

            const user = credential.user;


            // Save username to Authentication

            await updateProfile(user, {

                displayName: username

            });


            // Create private Firestore profile

            const userReference = doc(

                db,

                "users",

                user.uid

            );

            await setDoc(

                userReference,

                {

                    uid: user.uid,

                    email: user.email,

                    username: username,

                    grade: null,

                    school: "",

                    bio: "",

                    createdAt: serverTimestamp()

                },

                { merge: true }

            );


            get("registerForm").reset();

            await loadProfile(user);

            showStatus(
                "Account saved. Complete your profile."
            );

        } catch (error) {

            console.error(error);

            if (auth.currentUser) {

                await loadProfile(auth.currentUser);

            }

            showStatus(

                "Account setup error: " +

                (error.code || error.message)

            );

        } finally {

            accountBusy = false;

        }

    }
);


// Log into an existing account

get("loginForm").addEventListener(
    "submit",
    async function(event) {

        event.preventDefault();

        if (accountBusy) return;

        accountBusy = true;

        const email =
            get("loginEmail").value.trim();

        const password =
            get("loginPassword").value;

        showStatus("Logging in...");

        try {

            await persistenceReady;

            const credential =
                await signInWithEmailAndPassword(

                    auth,

                    email,

                    password

                );

            get("loginForm").reset();

            await loadProfile(credential.user);

        } catch (error) {

            console.error(error);

            showStatus(

                "Login failed: " +

                (error.code || error.message)

            );

        } finally {

            accountBusy = false;

        }

    }
);


// Load the student's profile

async function loadProfile(user) {

    get("loginSection").hidden = true;

    get("registerSection").hidden = true;

    get("profileSection").hidden = false;

    get("profileForm").hidden = true;

    get("profileForm").reset();

    get("profileEmail").value = user.email || "";

    renderSchools();

    showStatus("Loading your profile...");

    try {

        const userReference = doc(

            db,

            "users",

            user.uid

        );

        const snapshot = await getDoc(userReference);

        if (auth.currentUser?.uid !== user.uid) {

            return;

        }

        let profile = {};

        if (snapshot.exists()) {

            profile = snapshot.data();

        } else {

            // Recover missing account documents

            profile = {

                uid: user.uid,

                email: user.email,

                username: user.displayName || "",

                grade: null,

                school: "",

                bio: "",

                createdAt: serverTimestamp()

            };

            await setDoc(userReference, profile);

        }

        if (auth.currentUser?.uid !== user.uid) {

            return;

        }

        const communityApproved =
            await syncCommunityProfile(user, profile);


        // Restore saved information

        get("username").value =
            profile.username || "";

        get("grade").value =
            String(profile.grade || "");

        get("school").value =
            profile.school || "";

        get("bio").value =
            profile.bio || "";


        // Display profile information

        displayProfile(profile);


        // Ask new users to complete their profile

        if (

            !profile.username ||

            !profile.grade ||

            !profile.school

        ) {

            get("profileForm").hidden = false;

            showStatus("Complete your student profile.");

        } else if (!communityApproved) {

            showStatus(
                "Your community profile is awaiting administrator approval."
            );

        } else {

            showStatus("");

        }

    } catch (error) {

        console.error(error);

        if (auth.currentUser?.uid !== user.uid) {

            return;

        }

        get("profileForm").hidden = false;

        showStatus(

            "Unable to load profile: " +

            (error.code || error.message)

        );

    }

}


// Keep a minimal, non-approved profile for the connections community

async function syncCommunityProfile(user, profile) {

    const username =
        String(profile.username || user.displayName || "")
            .trim()
            .toLowerCase();

    if (!/^[a-z0-9_]{3,20}$/.test(username)) {

        return false;

    }

    const profileReference = doc(

        db,

        "profiles",

        user.uid

    );

    const snapshot = await getDoc(profileReference);

    if (auth.currentUser?.uid !== user.uid) {

        return false;

    }

    if (!snapshot.exists()) {

        await setDoc(

            profileReference,

            {
                username: username,
                schoolId: "",
                grade: null,
                verified: false,
                mentor: false,
                status: "pending",
                createdAt: serverTimestamp()
            }

        );

    } else {

        const communityProfile = snapshot.data();

        if (
            communityProfile.verified === true &&
            communityProfile.schoolId === "pilot_test"
        ) {

            return true;

        }

        if (
            communityProfile.verified !== false ||
            communityProfile.status !== "pending"
        ) {

            return false;

        }

    }

    if (auth.currentUser?.uid !== user.uid) {

        return false;

    }

    const grade = Number(profile.grade);

    const school =
        typeof profile.school === "string"
            ? profile.school.trim()
            : "";

    if (
        Number.isInteger(grade) &&
        grade >= 8 &&
        grade <= 12 &&
        school &&
        school !== "pilot_test"
    ) {

        await updateDoc(

            profileReference,

            {
                username: username,
                schoolId: school,
                grade: grade
            }

        );

    }

    return false;

}


// Display profile information

function displayProfile(profile) {

    const username =
        profile.username || "student";

    get("handle").textContent =
        "@" + username;


    // Avatar is optional

    if (get("avatar")) {

        get("avatar").textContent =
            username.charAt(0).toUpperCase();

    }


    const gradeNames = {

        8: "8th Grade",

        9: "Freshman",

        10: "Sophomore",

        11: "Junior",

        12: "Senior"

    };


    const school =
        profile.school || "School not selected";

    const grade =
        gradeNames[profile.grade] ||
        "Grade not selected";

    get("schoolGrade").textContent =
        school + " · " + grade;

}


// Open and close profile editing

get("editProfile").addEventListener(
    "click",
    function() {

        const form = get("profileForm");

        form.hidden = !form.hidden;

    }
);


// Save the student's profile

get("profileForm").addEventListener(
    "submit",
    async function(event) {

        event.preventDefault();

        const user = auth.currentUser;

        if (!user) {

            showStatus("Please log in first.");

            return;

        }


        const username =
            get("username").value.trim().toLowerCase();

        const grade =
            Number(get("grade").value);

        const school =
            get("school").value;

        const bio =
            get("bio").value.trim();


        // Validate profile information

        if (!/^[a-z0-9_]{3,20}$/.test(username)) {

            showStatus("Please enter a valid username.");

            return;

        }

        if (

            !Number.isInteger(grade) ||

            grade < 8 ||

            grade > 12 ||

            !school

        ) {

            showStatus("Select your grade and school.");

            return;

        }


        const profile = {

            uid: user.uid,

            email: user.email,

            username: username,

            grade: grade,

            school: school,

            bio: bio,

            updatedAt: serverTimestamp()

        };


        get("saveProfile").disabled = true;

        showStatus("Saving your profile...");

        try {

            const userReference = doc(

                db,

                "users",

                user.uid

            );

            await setDoc(

                userReference,

                profile,

                { merge: true }

            );

            const communityApproved =
                await syncCommunityProfile(user, profile);


            await updateProfile(user, {

                displayName: username

            });


            if (auth.currentUser?.uid !== user.uid) {

                return;

            }


            displayProfile(profile);

            get("profileForm").hidden = true;

            showStatus(
                communityApproved
                    ? "Profile saved successfully."
                    : "Profile saved. Your community profile is awaiting administrator approval."
            );

        } catch (error) {

            console.error(error);

            showStatus(

                "Unable to save profile: " +

                (error.code || error.message)

            );

        } finally {

            get("saveProfile").disabled = false;

        }

    }
);


// Stop existing connection listeners

function stopConnectionListeners() {

    connectionListeners.forEach(function(stop) {

        stop();

    });

    connectionListeners = [];

    get("followerCount").textContent = "0";

    get("followingCount").textContent = "0";

}


// Load live follower and following counts

async function loadConnectionCounts(user) {

    const version = ++connectionVersion;

    stopConnectionListeners();

    if (!user) return;

    get("followerCount").textContent = "—";

    get("followingCount").textContent = "—";

    try {

        // Check approved test profile

        const profileSnapshot = await getDoc(

            doc(db, "profiles", user.uid)

        );

        if (version !== connectionVersion) return;

        if (auth.currentUser?.uid !== user.uid) return;

        if (!profileSnapshot.exists()) return;

        const profile = profileSnapshot.data();

        if (

            profile.verified !== true ||

            profile.schoolId !== "pilot_test"

        ) {

            return;

        }


        // Find incoming connections

        const followersQuery = query(

            collection(db, "connections"),

            where("recipientId", "==", user.uid)

        );


        // Find outgoing connections

        const followingQuery = query(

            collection(db, "connections"),

            where("senderId", "==", user.uid)

        );


        // Listen for follower changes

        const stopFollowers = onSnapshot(

            followersQuery,

            function(snapshot) {

                if (version !== connectionVersion) return;

                if (auth.currentUser?.uid !== user.uid) return;

                const followers = snapshot.docs.filter(

                    item =>
                        item.data().status === "accepted"

                );

                get("followerCount").textContent =
                    followers.length;

            },

            function(error) {

                if (version !== connectionVersion) return;

                console.error(error);

                get("followerCount").textContent = "—";

            }

        );


        // Listen for following changes

        const stopFollowing = onSnapshot(

            followingQuery,

            function(snapshot) {

                if (version !== connectionVersion) return;

                if (auth.currentUser?.uid !== user.uid) return;

                const following = snapshot.docs.filter(

                    item =>
                        item.data().status === "accepted"

                );

                get("followingCount").textContent =
                    following.length;

            },

            function(error) {

                if (version !== connectionVersion) return;

                console.error(error);

                get("followingCount").textContent = "—";

            }

        );


        connectionListeners.push(

            stopFollowers,

            stopFollowing

        );

    } catch (error) {

        if (version !== connectionVersion) return;

        console.error("Connection counts unavailable:", error);

        get("followerCount").textContent = "—";

        get("followingCount").textContent = "—";

    }

}


// Automatically restore the user's session

onAuthStateChanged(
    auth,
    async function(user) {

        loadConnectionCounts(user);

        if (user) {

            if (!accountBusy) {

                await loadProfile(user);

            }

        } else {

            get("loginSection").hidden = false;

            get("registerSection").hidden = true;

            get("profileSection").hidden = true;

            get("profileForm").reset();

            get("profileEmail").value = "";

            get("handle").textContent = "@student";

            get("schoolGrade").textContent = "";

            if (get("avatar")) {

                get("avatar").textContent = "S";

            }

        }

    }
);


// Log out

get("logout").addEventListener(
    "click",
    async function() {

        try {

            await signOut(auth);

            showStatus("Successfully logged out.");

        } catch (error) {

            showStatus(

                "Unable to log out: " +

                (error.code || error.message)

            );

        }

    }
);


// Open followers and following pages

function makeCountClickable(id, tab) {

    const element = get(id).parentElement;

    element.setAttribute("role", "link");

    element.tabIndex = 0;

    function openConnections() {

        window.location.href =
            "connections.html?tab=" + tab;

    }

    element.addEventListener(
        "click",
        openConnections
    );

    element.addEventListener(
        "keydown",
        function(event) {

            if (event.key === "Enter") {

                openConnections();

            }

        }
    );

}

makeCountClickable("followerCount", "followers");

makeCountClickable("followingCount", "following");
