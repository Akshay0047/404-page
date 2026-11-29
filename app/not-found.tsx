import Link from "next/link";
import { DeadAir } from "./components/DeadAir";

export default function NotFound() {
  return (
    <div className="receiver">
      <header className="receiver-bar">
        <span className="bar-signal" aria-hidden="true" />
        <p>04:04 · dead air</p>
        <Link className="home-link" href="/">
          Back to the main broadcast
        </Link>
      </header>
      <main>
        <DeadAir />
      </main>
    </div>
  );
}