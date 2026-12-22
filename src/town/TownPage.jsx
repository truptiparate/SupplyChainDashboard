import { useEffect, useState } from "react";
import Cards from "./Cards.jsx";
import FreePlay from "./FreePlay.jsx";
import Level from "./Level.jsx";
import Menu from "./Menu.jsx";
import { LESSONS, lessonById } from "./lessons.js";
import { hasGame, loadGame } from "./games/index.js";
import { TOWN_CSS } from "./styles.js";

/* Chain Town, a 3D town that teaches how a supply chain works, one idea per level.
     #/town            all levels
     #/town/<level>    one level (ids in lessons.js)
     #/town/FIB-012    the game about that case (games/)
     #/town/watch      all levels, playing by themselves
     #/town/free       break and protect whatever you like
     #/town/cards      the ideas on one page
   `page` is the part after "town/"; `go(page)` opens another one. */
export default function TownPage({ page, go, onBack, onOpenCase }) {
  const [reel, setReel] = useState(0); // which level is playing in "just watch"
  const [games, setGames] = useState({}); // those opened so far
  const id = page.toUpperCase(), isGame = hasGame(id), lesson = isGame ? games[id] : lessonById(page);
  useEffect(() => { if (isGame && !games[id]) loadGame(id).then((g) => setGames((all) => ({ ...all, [id]: g }))); }, [isGame, id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (page !== "watch") setReel(0); }, [page]);
  // Esc goes one step back, like on the rest of the site
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") { if (isGame) onOpenCase(id); else if (page) go(""); else onBack(); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [page, isGame, go, onBack, onOpenCase]);

  return (
    <>
      <style>{TOWN_CSS}</style>
      {isGame && !lesson ? <p className="town-loading">Building the town…</p>
        : lesson ? <Level key={lesson.id} {...{ lesson, go, onOpenCase }} />
        : page === "watch" ? <Level key={`watch${reel}`} auto lesson={LESSONS[reel]} onDone={() => (reel + 1 < LESSONS.length ? setReel(reel + 1) : go(""))} {...{ go, onOpenCase }} />
        : page === "free" ? <FreePlay go={go} />
        : page === "cards" ? <Cards {...{ go, onOpenCase }} />
        : <Menu {...{ go, onBack }} />}
    </>
  );
}
