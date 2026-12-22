import Icon from "../components/Icon.jsx";
import { LESSONS } from "./lessons.js";
import { Bar, Pic } from "./ui.jsx";

/* The nine ideas on one page, to look back at or to print. */
export default function Cards({ go, onOpenCase }) {
  return (
    <div className="tn page">
      <Bar back={() => go("")} backText="Levels" sound={false} right={<button type="button" className="tn-pill" onClick={() => window.print()}><Icon name="print" size={15} /> <span>Print</span></button>} />
      <div className="tn-scroll">
        <h1>Nine ideas about supply chains</h1>
        <ul className="tn-cards">
          {LESSONS.map((l) => (
            <li key={l.id}>
              <Pic lesson={l} />
              <div>
                <h2>{l.name.term}</h2>
                <p className="tn-def">{l.name.line}</p>
                {l.tool && <p className="tn-tool"><Icon name={l.tool.icon} size={17} /> <span><b>{l.tool.name}.</b> {l.tool.text}</span></p>}
                <p className="tn-who">{l.real.who}</p>
                <p className="tn-links">
                  <button type="button" onClick={() => go(l.id)}>Play this idea</button>
                  <button type="button" onClick={() => onOpenCase(l.real.caseId)}>Read the real story</button>
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
