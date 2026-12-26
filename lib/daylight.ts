const CAMPUS = { latitude: 32.7299, longitude: -97.1131 };
/** How far below the horizon the sun is when the map turns dark, in degrees: about 20 minutes after sunset. */
const DARK = -4;

const rad = (degrees: number) => (degrees * Math.PI) / 180;

/** The sun's height over campus in degrees, within about half a degree. */
export function sunHeight(at: Date) {
  const days = at.getTime() / 86_400_000 - 10_957.5; // Since noon on January 1, 2000.
  const orbit = rad(357.529 + 0.98560028 * days);
  const longitude = rad(
    280.459 + 0.98564736 * days + 1.915 * Math.sin(orbit) + 0.02 * Math.sin(2 * orbit)
  );
  const lean = rad(23.439);
  const across = Math.atan2(Math.cos(lean) * Math.sin(longitude), Math.cos(longitude));
  const up = Math.asin(Math.sin(lean) * Math.sin(longitude));
  const turned = rad(280.46062 + 360.98564737 * days + CAMPUS.longitude) - across;
  const latitude = rad(CAMPUS.latitude);
  const height = Math.asin(
    Math.sin(latitude) * Math.sin(up) + Math.cos(latitude) * Math.cos(up) * Math.cos(turned)
  );
  return (height * 180) / Math.PI;
}

/** Whether it's dark on campus. It needs neither the network nor the student's position. */
export const isDark = (at: Date) => sunHeight(at) < DARK;
