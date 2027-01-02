/** Numbers that may change. Keep them here, never inside a screen. */
export const Settings = {
  /** Give up on a request after this long. */
  requestTimeoutMs: 15_000,
  /** The same, for requests that send photos. */
  uploadTimeoutMs: 60_000,
  /** Refresh the access token this long before it expires. */
  refreshEarlyMs: 30_000,
  /** The On Campus tab. */
  events: {
    /** "Starts in 40 min" shows when an event is this close. */
    startsSoonMinutes: 60,
    /** "Happening this week" covers this many days, today included. */
    weekDays: 7,
    /** How many cards it has at most. The list below has every event. */
    weekMost: 5,
  },
  social: {
    /** The service's own limits, in characters. */
    commentMost: 1000,
    /** How many the lists send at a time. */
    pageSize: 20,
    postMost: 1000,
    messageMost: 1000,
    aboutMost: 300,
    searchMost: 100,
    /** Search waits for a pause in typing. */
    searchPauseMs: 400,
    /** How often an open chat asks for new messages. Nothing asks while it's closed. */
    chatEveryMs: 5_000,
    /** How often Social and Chats look for new messages while they're in sight. */
    chatsEveryMs: 30_000,
    /** A chat shows the time again after a pause this long. */
    chatPauseMs: 60 * 60_000,
  },
  /** Marketplace's own limits, in characters. */
  market: { titleMost: 80, descriptionMost: 1000, messageMost: 1000, searchMost: 100 },
  /** The services' own limits for a post or a listing, in photos and bytes. */
  photos: { most: 4, fullMost: 200 * 1024, thumbMost: 20 * 1024 },
  /** Profile photos, which are square. The gateway refuses more than 64 KB for both files together. */
  profilePhoto: {
    fullMost: 44 * 1024,
    thumbMost: 12 * 1024,
    /** The thumbnail is sharp in circles up to this many points wide. */
    thumbUpTo: 48,
    zoomMost: 3,
  },
  /**
   * Reading a class schedule: how many pages of a PDF, the largest picture kept in memory, in pixels, and
   * how much larger than its printed size a PDF page is drawn.
   */
  schedule: {
    pagesMost: 10,
    pixelsMost: 12_000_000,
    pdfScale: 3,
    /** In characters. */
    courseMost: 40,
    roomMost: 10,
    /** The part of the screen that a day's buildings fit in, between the top line and the days. */
    clear: { left: 0.2, top: 0.32, right: 0.78, bottom: 0.62 },
    /** How far the rest of campus fades, from 0 to 1: its buildings, then the ground. */
    fade: { buildings: 0.55, ground: 0.3 },
    /** How much lighter a class building's roof is than its walls. */
    roofLighter: 0.12,
  },
  signIn: {
    /** The service allows 5 codes an hour for each address. */
    newCodeAfterMs: 30_000,
    /** Wait for a pause in typing before asking whether an alias is free. */
    aliasPauseMs: 400,
    /** The service's own limits on graduation: how far ahead, and when the account goes after it. */
    mostYearsAhead: 8,
    deletedAfterDays: 90,
  },
  /** The 3D map's camera, in model units (1 is about 225 m) and radians. */
  map: {
    fov: 40,
    /** Where the map opens: near the Central Library, facing north. */
    open: { x: 0.18, z: 0.05, distance: 3.75, heading: 0, tilt: 0.84 },
    /** The first time the map shows, it comes down from here while the buildings rise. */
    opening: { distance: 7.5, tilt: 0.35, seconds: 2.4, riseFrom: 0.12, riseTo: 0.72 },
    /** After the first frame, search, the buttons and the tab bar wait this long. They never wait longer than `giveUpMs`. */
    loading: { controlsAfterMs: 800, giveUpMs: 15_000 },
    /** The city fades out from `near` times the camera's distance until `far` units past that distance. */
    haze: { near: 1.15, far: 4.6 },
    limits: {
      minDistance: 0.5,
      maxDistance: 9,
      maxTilt: 1.05,
      // The middle of the screen stays on the model's ground. West is +X and north is +Z.
      west: 8.2,
      east: -3.2,
      south: -4.7,
      north: 3.7,
    },
    gestures: {
      // A real finger wobbles and lingers. Stricter than about 10 points and 0.5 s, taps get lost.
      dragSlop: 10,
      pinchSlop: 8,
      tiltSlop: 10,
      twistSlop: 0.2,
      tiltPerPoint: 0.006,
      tapMs: 500,
      doubleTapMs: 300,
      doubleTapDistance: 40,
      tapZoom: 2,
      tapZoomSeconds: 0.3,
      glideSeconds: 0.35,
      maxGlide: 4,
    },
    /** How far around a tap to look for a small building, in points. */
    fingerRadius: 14,
    labels: { most: 10, gap: 12, chooseEveryMs: 200 },
    /** Where a chosen building goes: across and down the screen, clear of its sheet. */
    focus: { across: 0.5, down: 0.36, closest: 2.4, seconds: 0.6 },
    /** The most a place may land from where it really is, in meters. The tests hold it to this. */
    converterLimit: 15,
  },
  /**
   * The picture of a building on a post. scripts/place-pictures.mjs draws it with these, in pixels, so
   * run it again after changing any. `tip` is how far down the pointer stands, as a share of the height.
   */
  placePicture: { width: 880, height: 220, tip: 0.82, quality: 0.7, view: { fov: 20, distance: 1.5, tilt: 0.84 } },
  /**
   * Walking times that the phone estimates itself, without asking for a route: 5.1 km/h, as Routes walks,
   * and how much longer the way is than a straight line. Measured on 24 real routes, Dec 27, 2026: within
   * 1 minute on average, and 2 at most.
   */
  walk: { metersPerMinute: 85, longerBy: 1.35 },
  route: {
    /** Ask for a new route after this far off the line, for this long, and no more often than this. */
    offMeters: 30,
    offMs: 10_000,
    everyMs: 15_000,
    /** Closer than this to the end counts as there. */
    arriveMeters: 15,
    /** The part of the screen that a route fits in, between the start and end card and the sheet. */
    clear: { left: 0.12, top: 0.3, right: 0.88, bottom: 0.54 },
    /** The line's width and its white edge, in points. */
    width: 11,
    edge: 3,
    /** On the way: where the student's place goes on the screen, how close, and when to go back to it. */
    follow: { across: 0.5, down: 0.6, distance: 1.5, afterTouchMs: 8_000 },
    /** Routes on campus use the street map too. False draws them on the 3D campus instead. */
    streetsOnCampus: true as boolean,
    /** How far past the edge of campus the street map takes over again, when it's false. */
    leaveCampusMeters: 60,
    /**
     * The street map. `top` and `bottom` are the shares of the screen that other parts cover, first
     * while choosing a route and then on the way. Apple's map uses `altitude`, Google's uses `zoom`.
     */
    streets: {
      choosing: { top: 0.2, bottom: 0.41 },
      going: { top: 0.3, bottom: 0.2 },
      margin: 44,
      tilt: 50,
      /** How close to follow: on foot, then riding or driving. */
      near: { altitude: 350, zoom: 18 },
      far: { altitude: 700, zoom: 17 },
      turnMs: 600,
    },
  },
  /** MavPulse: how often to ask while it's on the screen, and how old an answer may get and still show. */
  pulse: {
    conditions: { everyMs: 60_000, freshMs: 180_000 },
    shuttles: { everyMs: 10_000, freshMs: 60_000 },
    /**
     * A shuttle on the map: the part of the screen that its line fits in, between the top buttons and
     * the sheet, the share of the screen its stops may take, and how far the drawn line may cut corners,
     * in model units.
     */
    shuttleOnMap: {
      clear: { left: 0.1, top: 0.27, right: 0.9, bottom: 0.48 },
      listHeight: 0.27,
      cornerCut: 0.012,
    },
    /** The service's own limits on reports, so that most refusals need no request. */
    reports: { samePlaceMs: 120_000, windowMs: 600_000, most: 6 },
  },
  /** The phone's own position: how far it moves before the map hears, and when to stop trying. */
  position: {
    everyMeters: 5,
    giveUpMs: 20_000,
    /** For sorting a list: how old a known position may be, and how long the list waits for a new one. */
    recentMs: 5 * 60_000,
    listWaitMs: 2_000,
  },
} as const;
