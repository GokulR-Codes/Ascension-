// Shared page header: a world-name kicker above a plain, always-understandable title.
export default function PageHead({ kicker, title, children }: { kicker: string; title: string; children?: React.ReactNode }) {
  return <header className="pagehead"><span className="kicker">{kicker}</span><h1>{title}</h1>{children && <p>{children}</p>}</header>;
}
