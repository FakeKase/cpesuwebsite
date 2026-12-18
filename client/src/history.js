// A back link must go back, never add a page to the history: adding one makes
// the next "back" return to where you just left, round and round.

// A link sets this when the page it is on is where "back" should return to:
// <Link to="..." state={CAME_FROM_HERE}>.
export const CAME_FROM_HERE = { back: true };

// A message for the page we are about to go back to. Going back in history
// can't carry it in the location state.
let message = null;
export const leaveMessage = (next) => {
  message = next;
};
export const takeMessage = () => {
  const taken = message;
  message = null;
  return taken;
};
