import type { Metadata } from "next";

import { ShooterGame } from "./shooter-game";

export const metadata: Metadata = {
  title: "슈팅 게임",
};

export default function ShooterPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-6 py-10">
      <h1 className="font-heading text-2xl font-semibold">슈팅 게임</h1>
      <ShooterGame />
    </main>
  );
}
