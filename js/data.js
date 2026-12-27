// =====================================================================
// Site data. EDIT here to change project datasheets, the terminal's
// answers and the Nircha search demo — every page reads from this file.
// =====================================================================

export const PAGES = {
  about: 'index.html',
  experience: 'experience.html',
  projects: 'projects.html',
  stack: 'tech-stack.html',
};

export const LINKS = {
  linkedin: 'https://linkedin.com/in/ktttran',
  github: 'https://github.com/ktt-tran',
};

// `demo` names a live demo in js/demos.js (or null for none).
export const PROJECTS = [
  {
    slug: 'en-route', name: 'En Route', demo: 'route',
    line: 'Full-stack navigation and route optimization app with real-time route calculations.',
    stack: ['React Native', 'TypeScript', 'Python', 'Valhalla', 'SQLite', 'Docker'],
    built: [
      'Self-hosted navigation: pick your stops and it plans the trip.',
      'Expo Router app with MapLibre maps on both web and native.',
      'FastAPI back end in Docker Compose, with Valhalla routing and Nominatim geocoding on OpenStreetMap data.',
      'Route preview sheet and a trip timeline with a live checkpoint list.',
    ],
    repo: 'https://github.com/ktt-tran/en-route',
  },
  {
    slug: 'nircha', name: 'Nircha', demo: 'search',
    line: 'Self-hosted search engine for university and internship opportunities.',
    stack: ['Next.js', 'Go', 'Redis', 'Docker', 'BM25', 'SEO'],
    built: [
      'Ranks results with BM25, the same scoring the demo on this page runs.',
      'Go and Redis back end with a Next.js front end.',
      'Self-hosted and containerized with Docker.',
    ],
    repo: 'https://github.com/ktt-tran/Nircha',
  },
  {
    slug: 'phaselock', name: 'PhaseLock', demo: 'cipher',
    line: 'Audio-based encryption desktop application.',
    stack: ['Rust', 'Encryption', 'AEAD', 'XChaCha20-Poly1305'],
    built: [
      'A Rust desktop app that encrypts files using an audio file as the key.',
      'Authenticated encryption with XChaCha20-Poly1305, so tampering is detected.',
    ],
    repo: 'https://github.com/ktt-tran/PhaseLock',
  },
  {
    slug: 'otv', name: 'X-Traction Man OTV', demo: 'otv',
    line: 'Embedded over-terrain vehicle for obstacle navigation and payload extraction.',
    stack: ['C', 'Arduino', 'Embedded Systems Programming'],
    built: [
      'Arduino C firmware for ENES100 Team X-Traction Man.',
      'Split into OTV, Motors, Sensors, Navigation and Servo_Claw modules.',
      'Ultrasonic sensing to find a path through obstacles, then a servo claw to pick up the payload.',
    ],
    repo: 'https://github.com/ktt-tran/Xtraction-Man-OTV',
  },
  {
    slug: 'neighborly', name: 'Neighborly', demo: null,
    line: 'Full-stack community marketplace for sharing and renting equipment.',
    stack: ['React Native', 'Expo', 'TypeScript', 'Node.js', 'Firebase'],
    built: [
      'Built with the UMD Computer Catalyst team.',
      'User profiles, posting and sharing, and a personalized local feed.',
      'Firebase storage for user-uploaded equipment listings.',
      'Won Most Likely to Download.',
    ],
    repo: 'https://github.com/ktt-tran/Neighborly',
  },
  {
    slug: 'courtside', name: 'CourtSide', demo: null,
    line: 'A social app for finding community pick-up games.',
    stack: ['React Native', 'Next.js', 'Supabase'],
    built: ['Find a pick-up game near you and see who is playing.'],
    repo: 'https://github.com/ktt-tran/CourtSide',
  },
];

export const ROLES = [
  { title: 'Undergraduate Research Assistant', org: 'Auditory Perception and Modeling Lab', when: 'Jun 2025 to now',
    text: 'Signal processing in MATLAB to model binaural hearing and sound localization. Built ANMU, a data analysis tool and GUI for auditory nerve models.' },
  { title: 'App Developer', org: 'UMD Computer Catalyst', when: 'Nov 2025 to Apr 2026',
    text: 'Built Neighborly with React Native, Expo, TypeScript, Node.js and Firebase: profiles, posting, sharing and a local feed.' },
  { title: 'Lead Project Developer', org: 'CodeWorks, Code in the Schools', when: 'Jul 2022 to Oct 2022',
    text: 'Led a team training a Python chatbot on program FAQs, ran Agile workflows and mentored junior developers.' },
];

export const STACK = {
  'System design': ['Software Development','Systems Design','Systems Architecture','Application Design','Embedded Systems Design','Embedded Systems Programming','Embedded Software','Computer Architecture','Computer Systems','Compilers','Memory Management','Middleware','Database Management','Object-Oriented Programming (OOP)','Data Structures & Algorithms','RESTful API','Graphical User Interface','Signal Processing','Signal Analysis','Data Analysis','Statistical Modeling','Bluetooth','Wireless Communication','Remote Navigation','Mechanical Systems','Testing','Debugging','Agile','Project Management','Time Management'],
  'Languages': ['TypeScript','JavaScript','Python','Java','C/C++','Go','Rust','SQL','HTML','MATLAB','Verilog HDL','Arduino C'],
  'Developer tools': ['Git','Docker','Linux','Ubuntu','Unix','WSL','VS Code','Eclipse','GNU Debugger','Atlassian Jira','Supabase','Firebase','Redis','PostgreSQL','SQLite'],
  'Frameworks': ['React','React Native','Expo','Node.js','Next.js','Tailwind CSS','Fastify','FastAPI','BullMQ','NumPy'],
};
