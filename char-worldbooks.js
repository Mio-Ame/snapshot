// Native per-character bindings, independent of the active chat.
export function cleanCharacterWorldbooks(books, primary = null) {
  return [...new Set((Array.isArray(books) ? books : [])
    .filter(book => typeof book === 'string').map(book => book.trim()).filter(book => book && book !== primary))];
}

export function readCharacterWorldbooks(card, charLore = []) {
  const primary = String(card?.data?.extensions?.world || '').trim() || null;
  const fileName = String(card?.avatar || '').replace(/\.[^/.]+$/, '');
  const books = (Array.isArray(charLore) ? charLore : [])
    .filter(item => fileName && item?.name === fileName)
    .flatMap(item => Array.isArray(item.extraBooks) ? item.extraBooks : []);
  return { primary, additional: cleanCharacterWorldbooks(books, primary) };
}
