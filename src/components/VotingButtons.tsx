"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ThumbsUp, ThumbsDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { castDisagreeReasonAction, castVoteAction } from "@/app/actions/vote";
import type { VoteType } from "@/lib/votes";
import { DISAGREE_REASONS, type Verdict } from "@/lib/disagree-reasons";

// Returns a persistent UUID for this browser, creating one if needed.
// Used server-side to enforce one vote per browser identity per day.
const getVoterToken = (): string => {
  let token = localStorage.getItem("voter_token");
  if (!token) {
    token = crypto.randomUUID();
    localStorage.setItem("voter_token", token);
  }
  return token;
};

// Set just before reloading a page that was still on an earlier day, so the
// reloaded page can explain itself. Timed rather than removed once read: the
// buttons can re-render between setting it and the reload.
const NEW_DAY_KEY = "vote_new_day";
const NEW_DAY_NOTICE_MS = 30_000;

interface VotingButtonsProps {
  date: string;
  agreeCount: number;
  disagreeCount: number;
  // The verdict and season the voter saw, recorded with the Umami event.
  verdict: "good" | "bad";
  season: string;
  // Extra buttons for the same row (the home page's Share).
  children?: ReactNode;
}

// Umami's tracker script is loaded in layout.tsx. Optional because ad
// blockers often stop it from loading, and that must never affect voting.
declare global {
  interface Window {
    umami?: { track: (event: string, data?: Record<string, string>) => void };
  }
}

const VotingButtons = ({ date, agreeCount, disagreeCount, verdict, season, children }: VotingButtonsProps) => {
  const [counts, setCounts] = useState({ agree: agreeCount, disagree: disagreeCount });
  const [hasVoted, setHasVoted] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [voteError, setVoteError] = useState(false);
  // "updated": the reload brought today's page. "waiting": it's still the old one.
  const [newDayNotice, setNewDayNotice] = useState<"updated" | "waiting" | null>(null);
  // After a fresh disagree vote: ask why, with the verdict as it was when they
  // voted (the page re-renders after voting and could, rarely, flip it).
  const [reasonPrompt, setReasonPrompt] = useState<Verdict | null>(null);
  const [reasonSent, setReasonSent] = useState(false);

  useEffect(() => {
    // Read after mount, not during render — localStorage doesn't exist on the
    // server, and reading it during the initial client render would produce a
    // hydration mismatch against the server-rendered (always "not voted") HTML.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHasVoted(localStorage.getItem(`voted_${date}`) === "true");
    const [oldDate, at] = (sessionStorage.getItem(NEW_DAY_KEY) ?? "").split(" ");
    if (oldDate && Date.now() - Number(at) < NEW_DAY_NOTICE_MS) {
      setNewDayNotice(oldDate === date ? "waiting" : "updated");
    }
  }, [date]);

  // Voting re-renders the page with fresh props, while the local state holds
  // the older count plus this vote. Those can arrive in either order, and both
  // counts only ever grow, so the higher one is always the current one.
  const agree = Math.max(counts.agree, agreeCount);
  const disagree = Math.max(counts.disagree, disagreeCount);

  const handleVote = async (voteType: VoteType) => {
    if (hasVoted || isPending) return;
    setVoteError(false);
    setNewDayNotice(null);
    setIsPending(true);
    try {
      const result = await castVoteAction(date, voteType, getVoterToken());
      if (result.newDay) {
        sessionStorage.setItem(NEW_DAY_KEY, `${date} ${Date.now()}`);
        window.location.reload();
        return;
      }
      localStorage.setItem(`voted_${date}`, "true");
      setHasVoted(true);
      if (!result.alreadyVoted) {
        // Umami adds the country, region and city from its own session, so
        // the event carries no location or voter identity of its own.
        window.umami?.track("vote", { choice: voteType, verdict, season });
        setCounts((prev) => ({ ...prev, [voteType]: prev[voteType] + 1 }));
        if (voteType === "disagree") setReasonPrompt(verdict);
      }
    } catch (error) {
      console.error("Error updating vote:", error);
      setVoteError(true);
    } finally {
      setIsPending(false);
    }
  };

  // Optional and one tap. Thanks is shown straight away whatever happens, since
  // the vote is already saved and a lost reason isn't worth bothering anyone.
  const sendReason = (promptVerdict: Verdict, reason: string) => {
    setReasonSent(true);
    window.umami?.track("disagree_reason", { verdict: promptVerdict, reason, season });
    castDisagreeReasonAction(date, promptVerdict, reason, getVoterToken()).catch((error) =>
      console.error("Error recording reason:", error),
    );
  };

  return (
    <div className="flex flex-col items-center">
      <div className="flex flex-wrap justify-center gap-3">
        <Button
          variant="outline"
          onClick={() => handleVote("agree")}
          disabled={hasVoted || isPending}
          className="rounded-full gap-2 px-4 hover:bg-green-50 hover:border-green-300"
          title="I agree with this assessment"
          aria-label={`Agree (${agree})`}
        >
          <ThumbsUp className="h-5 w-5 text-green-600" />
          <span className="text-sm font-semibold text-green-700 tabular-nums">{agree}</span>
        </Button>
        <Button
          variant="outline"
          onClick={() => handleVote("disagree")}
          disabled={hasVoted || isPending}
          className="rounded-full gap-2 px-4 hover:bg-red-50 hover:border-red-300"
          title="I disagree with this assessment"
          aria-label={`Disagree (${disagree})`}
        >
          <ThumbsDown className="h-5 w-5 text-red-600" />
          <span className="text-sm font-semibold text-red-700 tabular-nums">{disagree}</span>
        </Button>
        {children}
      </div>

      {newDayNotice && (
        <p role="status" className="mt-4 max-w-md rounded-xl bg-white/85 px-4 py-3 text-center text-sm font-medium text-gray-700 shadow-sm">
          {newDayNotice === "updated"
            ? "It's a new day in Wellington! Here's today's verdict."
            : "It's a new day in Wellington! Today's verdict is on its way. Please reload in a minute."}
        </p>
      )}

      {voteError && (
        <p className="text-xs text-red-500 text-center mt-3">
          Couldn&apos;t record your vote — please try again.
        </p>
      )}

      {reasonPrompt && (
        // Its own light card, so it reads on every home page background,
        // including the dark special-date ones.
        <div className="mt-4 max-w-md rounded-xl bg-white/85 px-4 py-3 text-center text-gray-700 shadow-sm">
          {reasonSent ? (
            <p className="text-sm font-medium" role="status">Thanks, noted.</p>
          ) : (
            <>
              <p className="text-sm font-medium mb-2">
                {DISAGREE_REASONS[reasonPrompt].question}{" "}
                <span className="font-normal text-gray-500">(optional)</span>
              </p>
              <div className="flex flex-wrap justify-center gap-2" role="group" aria-label="Reason for disagreeing">
                {DISAGREE_REASONS[reasonPrompt].options.map(({ key, label }) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => sendReason(reasonPrompt, key)}
                    className="rounded-full border border-gray-300 bg-white px-3 py-1.5 text-xs font-semibold text-gray-700 hover:border-gray-400 hover:bg-gray-50"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default VotingButtons;
