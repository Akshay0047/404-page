import { TowerMark } from "./components/TowerMark";

export default function Home() {
  return (
    <main className="home-broadcast">
      <TowerMark className="tower home-tower" />
      <div>
        <p className="text-sm tracking-wide text-[var(--muted)] uppercase">
          KWOX · relay point
        </p>
        <h1 className="mt-2 text-xl font-semibold">Main broadcast</h1>
        <p className="mt-4 text-[var(--bone)]">
          This is the live frequency for the site. If you followed a link that does
          not answer here, it may have gone off air at 04:04.
        </p>
        <p className="mt-6 text-sm text-[var(--muted)]">
          Wrong address? Type it in the bar and see what answers.
        </p>
      </div>
    </main>
  );
}