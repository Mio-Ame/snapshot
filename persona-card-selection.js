export function togglePersonaCardSelection(currentId, clickedId) {
  return currentId === clickedId ? '' : clickedId;
}
