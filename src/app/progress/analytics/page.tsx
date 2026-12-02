'use client';
import dynamic from 'next/dynamic';
import PageHead from '../../components/PageHead';
import ProgressTabs from '../ProgressTabs';
// Recharts is the heaviest dependency: load it only when this route is opened.
const AnalyticsPanel = dynamic(() => import('../AnalyticsPanel'), { loading: () => <p className="muted" role="status">Loading charts…</p> });
export default function AnalyticsPage() { return <><PageHead kicker="Hunter report" title="Analytics">Study time, active days and where your XP came from, over the range you pick.</PageHead><ProgressTabs /><AnalyticsPanel /></>; }
