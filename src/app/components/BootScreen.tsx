export default function BootScreen() {
  return <main className="boot" role="status" aria-live="polite">
    <svg className="boot-sigil" viewBox="0 0 100 100" aria-hidden="true">
      <circle className="boot-ring" cx="50" cy="50" r="43" fill="none" />
      <path className="boot-mark" d="M50 18 76 72H63l-5-12H42l-5 12H24L50 18Zm4 31-4-10-4 10h8Z" />
      <path className="boot-spark" d="m78 25 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" />
    </svg>
    <p className="boot-brand">ASCENSION <span>· THE ARCHIVE</span></p>
    <p className="boot-state">Loading your data from this device…</p>
    <blockquote className="boot-quote">“Even the quietest step changes where the horizon begins.”</blockquote>
    <cite>The Archive</cite>
  </main>;
}
