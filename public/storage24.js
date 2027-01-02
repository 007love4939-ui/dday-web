// Keep the existing browser storage namespace when upgrading the game.
export const storageKey = name => 'dday24:'+name
export const soloKey = storageKey('solo')
