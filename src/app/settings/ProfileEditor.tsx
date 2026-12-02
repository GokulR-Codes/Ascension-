'use client';
import { useEffect, useState } from 'react';
import { useApp } from '../AppProvider';
import AvatarPicker from '../components/AvatarPicker';

export default function ProfileEditor() {
  const { data, update } = useApp(); const [name, setName] = useState(data.name); const [error, setError] = useState(''); const [saved, setSaved] = useState(false);
  useEffect(() => setName(data.name), [data.name]);
  const save = () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean || clean.length > 40 || !/^[\p{L}\p{M}\p{N} _.'-]+$/u.test(clean)) { setError('Enter a name using 1–40 letters, numbers, spaces, apostrophes, periods or hyphens.'); setSaved(false); return; }
    update(d => ({ ...d, name: clean })); setName(clean); setError(''); setSaved(true);
  };
  return <fieldset data-guide="settings-profile"><legend>Profile</legend>
    <label className="check" htmlFor="profile-name">Display name</label>
    <div className="row profile-name-row"><input id="profile-name" maxLength={40} autoComplete="name" value={name} onChange={e => { setName(e.target.value); setSaved(false); }} onKeyDown={e => { if (e.key === 'Enter') save(); }} /><button className="ghost sm" type="button" onClick={save}>Save name</button></div>
    {error && <p className="err" role="alert">{error}</p>}{saved && <p className="muted" role="status">Profile name saved on this device.</p>}
    <AvatarPicker value={data.avatar} title="Profile portrait" onChange={avatar => update(d => ({ ...d, avatar }))} />
  </fieldset>;
}
