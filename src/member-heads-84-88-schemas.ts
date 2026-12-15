import * as z from "zod/v4";

// Input schemas for the agent-safe rows of heads 84, 87, 88 and 93: the advertising channel
// reads, the 080 number read, the messaging experiment reads and the sender-number limit board.
//
// Every object is closed. The audience is required and has no default, because the question
// "may this workspace address a non-friend audience" is not the same question as "may it
// address its friends", and an adapter that picked one would answer something the caller did
// not ask.
const identifier = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9_-]+$/);

/** The 080 read takes nothing: a member may only ask about its own workspace. */
export const blockCallInput = z.strictObject({});

export const adChannelInput = z.strictObject({ profile_id: identifier });
export const adChannelEligibilityInput = z.strictObject({
  profile_id: identifier,
  audience: z.enum([
    "FRIEND",
    "NON_FRIEND",
    "FRIEND_THEN_NON_FRIEND",
    "FRIEND_GROUP_BROADCAST",
  ]),
});

/** The experiment list takes nothing; the detail read takes the experiment. */
export const experimentListInput = z.strictObject({});
export const experimentInput = z.strictObject({ experiment_id: identifier });

/**
 * The head-93 board read takes nothing: a member reads only its own ceilings, and the 사업자
 * they are summed under is resolved from the session rather than named by the caller.
 */
export const senderNumberLimitsInput = z.strictObject({});
