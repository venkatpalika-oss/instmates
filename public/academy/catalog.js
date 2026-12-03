// InstMates Academy — static course registry (AC1A, refined in AC1A-R1).
//
// Single source of truth for schools, courses and lab links. Academy pages are
// hand-written static HTML so they read without JavaScript; the site tests
// assert that every page agrees with this registry. Nothing here is fetched
// at runtime and no page stores or sends learner data.

/** The four schools are information-architecture categories, not platforms. */
export const SCHOOLS = [
  { id: 'instrumentation', name: 'School of Instrumentation',
    scope: 'Field instruments, electrical fundamentals, signals, calibration and troubleshooting method.' },
  { id: 'process-analyzers', name: 'School of Process Analyzers',
    scope: 'Analyzer principles, sampling systems, analyzer calibration and analyzer troubleshooting.' },
  { id: 'industrial-applications', name: 'School of Industrial Applications',
    scope: 'Process units and applications where measurement quality matters.' },
  { id: 'virtual-laboratory', name: 'Virtual Industrial Laboratory',
    scope: 'Hands-on browser simulators used by Academy courses.' },
];

/**
 * Beyond the Sensor: the owner's existing 12-episode video series. Titles and
 * order are the owner's curriculum and must not be renamed or reordered.
 * videoId: a published episode on the InstMates YouTube channel (mapping
 * provisionally accepted by the owner on 2026-12-03; Episode 1 is matched by
 * topic and by Episode 2's "previous episode" note, not by its own title).
 * lesson: null until an Academy lesson page is authorized and published.
 */
export const BEYOND_THE_SENSOR_EPISODES = [
  { number: 1, title: 'Power Supply', videoId: '2MxXlfqoKdI', lesson: null },
  { number: 2, title: 'Grounding, Earthing and Shielding', videoId: 'luEMf5tgsb4', lesson: null },
  { number: 3, title: 'Electrical Signals', videoId: '7-CMqQd9gv0', lesson: null },
  { number: 4, title: 'Analog and Digital Electronics', videoId: 'rP3zyVFr2aw', lesson: null },
  { number: 5, title: 'Sensors and Transducers', videoId: null, lesson: null },
  { number: 6, title: 'Temperature Measurement and Control', videoId: null, lesson: null },
  { number: 7, title: 'Electrical Noise and EMI', videoId: null, lesson: null },
  { number: 8, title: 'Relays, Solenoids and Interlocks', videoId: null, lesson: null },
  { number: 9, title: 'Motors, Pumps and Actuators', videoId: null, lesson: null },
  { number: 10, title: 'Electrical Protection and Hazardous Areas', videoId: null, lesson: null },
  { number: 11, title: 'Industrial Communication Protocols', videoId: null, lesson: null },
  { number: 12, title: 'Systematic Troubleshooting', videoId: null, lesson: null },
];

/**
 * indexable: true only for meaningful, completed pages. A course still in
 * preparation is served with robots noindex and kept out of the sitemap.
 */
export const COURSES = [
  { id: 'beyond-the-sensor', title: 'Beyond the Sensor', format: 'Video series',
    href: '/academy/courses/beyond-the-sensor/', school: 'instrumentation', crossListed: ['process-analyzers'],
    status: 'videos-published', indexable: true },
  { id: 'practical-instrumentation-fundamentals', title: 'Practical Instrumentation Fundamentals', format: 'Lesson course',
    href: '/academy/courses/practical-instrumentation-fundamentals/', school: 'instrumentation', crossListed: [],
    status: 'in-preparation', indexable: false, provisionalTitle: true,
    plannedLessons: [
      'The measurement chain',
      'Live zero and the 4–20 mA signal',
      'When the DCS disagrees with the transmitter',
      'As-found and as-left calibration',
      'When the analyzer is the sensor',
    ],
    labs: ['/simulations/4-20ma-loop/', '/simulations/pressure-transmitter-calibration/'] },
];

/**
 * Existing simulators. Academy links to their canonical routes and never modifies them.
 * summary: one concise educational description shown on Academy simulator cards.
 */
export const LABS = [
  { id: '4-20ma-loop', title: '4–20 mA transmitter & loop', href: '/simulations/4-20ma-loop/', kind: 'Instrumentation simulator',
    summary: 'Scale a transmitter output and trace current-loop faults from the field device to the PLC or DCS input.' },
  { id: 'pressure-transmitter-calibration', title: 'Pressure Transmitter Calibration', href: '/simulations/pressure-transmitter-calibration/', kind: 'Calibration bench',
    summary: 'Run a five-point pressure calibration and compare as-found and as-left results against tolerance.' },
  { id: 'desalter', title: 'Desalter Training Simulator', href: '/labs/desalter/', kind: 'Process unit lab',
    summary: 'Raise the interface, bias a protection channel and compare process, DCS trend and ESD views.' },
  { id: 'oxymitter-4000', title: 'Oxymitter 4000 Oxygen Analyzer', href: '/labs/oxymitter-4000/', kind: 'Analyzer lab',
    summary: 'Explore in-situ flue-gas oxygen measurement and analyzer diagnostics on an educational model.' },
];

/**
 * Inventory shown on the Academy home. Every count is derived from verified registry
 * content; published videos are not Academy lessons (every lesson is still null).
 */
export const INVENTORY = {
  schools: SCHOOLS.length,
  publishedVideos: BEYOND_THE_SENSOR_EPISODES.filter((e) => e.videoId).length,
  simulators: LABS.length,
};

/** Every Academy route built in AC1A. Indexable routes are exactly those in the sitemap. */
export const ROUTES = [
  { path: '/academy/', indexable: true },
  { path: '/academy/courses/', indexable: true },
  { path: '/academy/courses/beyond-the-sensor/', indexable: true },
  { path: '/academy/courses/practical-instrumentation-fundamentals/', indexable: false },
  { path: '/academy/about/', indexable: true },
];
