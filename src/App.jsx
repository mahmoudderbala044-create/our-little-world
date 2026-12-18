import React from 'react';
import { useWorld } from './store';
import { BottomNav, ConnBanner, FloatingBits, MusicButton, Toast } from './ui';
import { BootError, Setup, Waiting, Welcome } from './screens/Start';
import Home from './screens/Home';
import Game from './screens/Game';
import Daily from './screens/Daily';
import Chat from './screens/Chat';
import Bank from './screens/Bank';
import Journal from './screens/Journal';
import Notes from './screens/Notes';
import Timeline, { Dreams } from './screens/Timeline';
import Settings, { Favorites, Summary } from './screens/Settings';

function Screen() {
  const { phase, members, nav, entered } = useWorld();
  if (phase === 'loading') return <main className="start"><div className="loader big" aria-label="loading"><i /><i /><i /></div></main>;
  if (phase === 'setup') return <Setup />;
  if (phase === 'error') return <BootError />;
  if (phase === 'welcome') return <Welcome />;
  if (!members.length) return <main className="start"><div className="loader big" aria-label="loading"><i /><i /><i /></div></main>;
  if ((members.length < 2 || !entered) && nav.name !== 'settings') return <Waiting />;
  switch (nav.name) {
    case 'game': return <Game id={nav.arg} />;
    case 'daily': return <Daily />;
    case 'chat': return <Chat />;
    case 'bank': return <Bank game={nav.arg} />;
    case 'journal': return <Journal />;
    case 'notes': return <Notes />;
    case 'timeline': return <Timeline />;
    case 'dreams': return <Dreams />;
    case 'favorites': return <Favorites />;
    case 'summary': return <Summary />;
    case 'settings': return <Settings />;
    default: return <Home />;
  }
}

export default function App() {
  const { phase, members, nav, entered } = useWorld();
  const inRoom = phase === 'room' && members.length >= 2 && entered;
  return (
    <div className={'app ' + (inRoom ? 'with-nav' : '')}>
      <FloatingBits />
      <ConnBanner />
      <div className="screen" key={nav.name + (nav.arg || '') + phase}><Screen /></div>
      {inRoom && <BottomNav />}
      <MusicButton />
      <Toast />
    </div>
  );
}
