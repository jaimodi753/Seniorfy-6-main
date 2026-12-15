// Starter directory; confirm school names and grade offerings before launch.
export const schools = [
    'Alexis I. du Pont High School',
    'Appoquinimink High School',
    'Archmere Academy',
    'Brandywine High School',
    'Caesar Rodney High School',
    'Cape Henlopen High School',
    'Caravel Academy',
    'Charter School of Wilmington',
    'Christiana High School',
    'Concord High School',
    'Conrad Schools of Science',
    'Delaware Military Academy',
    'Delaware Valley Classical School',
    'Delcastle Technical High School',
    'Delmar High School',
    'Dover High School',
    'Early College School at Delaware State University',
    'First State Military Academy',
    'Freire Charter School Wilmington',
    'Glasgow High School',
    'Hodgson Vocational Technical High School',
    'Howard High School of Technology',
    'Indian River High School',
    'John Dickinson School',
    'Lake Forest High School',
    'Laurel High School',
    'Middletown High School',
    'Milford High School',
    'Mount Pleasant High School',
    'Newark Charter School',
    'Newark High School',
    'Odessa High School',
    'Padua Academy',
    'Polytech High School',
    'Red Lion Christian Academy',
    'Saint Elizabeth School',
    "Saint Mark's High School",
    'Salesianum School',
    'Seaford High School',
    'Smyrna High School',
    "St. Andrew's School",
    'St. Georges Technical High School',
    'Sussex Academy',
    'Sussex Central High School',
    'Sussex Technical High School',
    'Tatnall School',
    'Tower Hill School',
    'William Penn High School',
    'Wilmington Christian School',
    'Wilmington Friends School',
    'Woodbridge High School'
].sort();

const search = document.getElementById('search');
const select = document.getElementById('school');
const results = document.getElementById('results');
const count = document.getElementById('count');

export function renderSchools() {
    const query = search.value.trim().toLowerCase();
    const matches = schools.filter(function(school) {
        return school.toLowerCase().includes(query);
    });
    if (select) {
        const previous = select.value;
        select.replaceChildren(new Option('Choose a school', ''));
        for (const school of matches) {
            select.add(new Option(school, school));
        }
        select.value = matches.includes(previous) ? previous : '';
    }
    if (results) {
        results.replaceChildren();
        for (const school of matches) {
            const card = document.createElement('article');
            const heading = document.createElement('h3');
            heading.textContent = school;
            card.append(heading);
            results.append(card);
        }
    }
    count.textContent = matches.length + ' schools found';
}
search.addEventListener('input', renderSchools);
renderSchools();
