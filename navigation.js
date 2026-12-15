
// Find the navigation header

const header = document.querySelector("header");


// Create the progress bar container

const progressContainer =
    document.createElement("div");

progressContainer.className =
    "scroll-progress-container";


// Create the progress bar

const progressBar =
    document.createElement("div");

progressBar.className =
    "scroll-progress-bar";


// Add the progress bar underneath the menu

progressContainer.appendChild(progressBar);

header.appendChild(progressContainer);


// Calculate how far the user has scrolled

function updateScrollProgress() {

    const scrollPosition = window.scrollY;

    const pageHeight =
        document.documentElement.scrollHeight;

    const windowHeight =
        window.innerHeight;

    const scrollableHeight =
        pageHeight - windowHeight;

    let scrollPercentage = 0;

    if (scrollableHeight > 0) {

        scrollPercentage =
            (scrollPosition / scrollableHeight) * 100;

    }

    scrollPercentage = Math.max(
        0,
        Math.min(100, scrollPercentage)
    );

    progressBar.style.width =
        scrollPercentage + "%";

}


// Update the bar when scrolling

window.addEventListener(
    "scroll",
    updateScrollProgress
);


// Update when the window changes size

window.addEventListener(
    "resize",
    updateScrollProgress
);


// Update when the page finishes loading

window.addEventListener(
    "load",
    updateScrollProgress
);


// Initialize the progress bar

updateScrollProgress();
