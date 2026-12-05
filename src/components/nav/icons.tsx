// Filled 24px icons for the bottom navigation (Home.dc.html).
const paths = {
  home: "M12 3 2 11.2h3V20h5.2v-5.6h3.6V20H19v-8.8h3z",
  talk: "M12 3.5c-5.5 0-10 3.6-10 8.1 0 2.1 1 4 2.6 5.4l-1 3.9 4.4-2c1.2.5 2.6.7 4 .7 5.5 0 10-3.6 10-8S17.5 3.5 12 3.5z",
  learn: "M2.5 5.2C5 4.3 8.2 4.3 11 5.6V20c-2.8-1.3-6-1.3-8.5-.4zM13 5.6c2.8-1.3 6-1.3 8.5-.4v14.4c-2.5-.9-5.7-.9-8.5.4z",
  help: "M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25c1.1.37 2.3.57 3.6.57a1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.45.57 3.57a1 1 0 0 1-.25 1z",
  safety: "M12 2 4 5.2v6.1c0 5 3.4 9.4 8 10.7 4.6-1.3 8-5.7 8-10.7V5.2z",
} as const;

export function NavIcon({ name, className }: { name: keyof typeof paths; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className ?? "size-6"} fill="currentColor">
      <path d={paths[name]} />
    </svg>
  );
}
