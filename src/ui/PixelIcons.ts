export type PixelIconId =
  | 'hp'
  | 'food'
  | 'water'
  | 'warm'
  | 'sleep'
  | 'coin'
  | 'bag'
  | 'craft'
  | 'quests'
  | 'map'
  | 'menu'
  | 'sprint'
  | 'jump'
  | 'build'
  | 'rotate'
  | 'cancel'
  | 'chop'
  | 'mine'
  | 'gather'
  | 'pick_fruit'
  | 'drink'
  | 'fill_bottle'
  | 'campfire'
  | 'chest'
  | 'workbench'
  | 'beacon'
  | 'shelter'
  | 'tent'
  | 'landmark'
  | 'talk'
  | 'animal'
  | 'eat'
  | 'farm'
  | 'interior_bed'
  | 'interior_lantern'
  | 'interior_chest'
  | 'interior_exit'
  | 'sort'
  | 'fish'
  | 'board_raft'
  | 'station'
  | 'wardrobe'
  | 'signpost'
  | 'waystone'
  | 'rain_barrel'
  | 'composter'
  | 'zoom'
  | 'lock'
  | 'CLEAR'
  | 'CLOUDY'
  | 'LIGHT_RAIN'
  | 'HEAVY_RAIN'
  | 'STORM'
  | 'SNOWFALL'
  | 'SNOWSTORM'
  | 'FOG';

export function pixelSvg(id: PixelIconId | string, size = 18): string {
  const s = `<svg width="${size}" height="${size}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">`;
  const e = `</svg>`;

  switch (id) {
    case 'hp':
      return `${s}<path fill="#ff6b6b" d="M3 4h3v1h1v1h2V5h1V4h3v1h1v4h-1v2h-2v2H9v1H7v-1H5v-2H3V9H2V5h1z"/><path fill="#ffc2c2" d="M4 5h2v2H4z"/>${e}`;
    case 'food':
      return `${s}<path fill="#f5a642" d="M4 4h6v1h2v5h-2v1H4v-1H3V5h1z"/><path fill="#e8e0c8" d="M12 7h2v2h-2z"/><path fill="#ffd68a" d="M5 6h3v2H5z"/>${e}`;
    case 'water':
    case 'drink':
      return `${s}<path fill="#5ec4f7" d="M7 2h2v2h1v2h2v5h-1v2H5v-2H4V6h2V4h1z"/><path fill="#c4eeff" d="M6 7h2v4H6z"/>${e}`;
    case 'fill_bottle':
      return `${s}<path fill="#c4eeff" d="M6 2h4v2H9v2h3v7H4V6h3V4H6z"/><path fill="#48a7db" d="M5 9h6v3H5z"/>${e}`;
    case 'warm':
    case 'campfire':
      return `${s}<path fill="#f57a28" d="M7 2h2v2h2v3h1v4h-2v2H6v-2H4V7h1V4h2z"/><path fill="#ffe878" d="M7 6h2v5H7z"/>${e}`;
    case 'sleep':
    case 'interior_bed':
      return `${s}<path fill="#a388f5" d="M6 2h5v1H9v1H8v2H7v3h1v2h2v1h2v1H7v-1H5v-2H4V6h1V4h1z"/><path fill="#ffe89c" d="M11 3h2v1h-2zm1 2h2v1h-2z"/>${e}`;
    case 'coin':
      return `${s}<path fill="#f5c542" d="M5 2h6v1h2v2h1v6h-1v2h-2v1H5v-1H3v-2H2V5h1V3h2z"/><path fill="#fff09c" d="M6 4h4v1H6zm1 2h2v5H7z"/>${e}`;
    case 'bag':
    case 'chest':
    case 'interior_chest':
      return `${s}<path fill="#b37140" d="M5 3h6v2H5zM3 5h10v9H3z"/><path fill="#e8c456" d="M7 8h2v3H7z"/><path fill="#7a4926" d="M3 8h4v1H3zm6 0h4v1H9z"/>${e}`;
    case 'craft':
    case 'workbench':
      return `${s}<path fill="#b8c4d0" d="M4 3h8v3H9v2H7V6H4z"/><path fill="#9e6d40" d="M7 6h2v8H7z"/>${e}`;
    case 'quests':
      return `${s}<path fill="#ebd9b5" d="M4 2h8v12H4z"/><path fill="#8c5d36" d="M3 2h1v12H3zm9 0h1v12h-1z"/><path fill="#524634" d="M6 5h4v1H6zm0 3h4v1H6zm0 3h3v1H6z"/>${e}`;
    case 'map':
    case 'landmark':
      return `${s}<path fill="#62b573" d="M2 3h4v10H2zm8 0h4v10h-4z"/><path fill="#ebd494" d="M6 3h4v10H6z"/><path fill="#e05252" d="M7 6h2v2H7z"/>${e}`;
    case 'menu':
      return `${s}<path fill="currentColor" d="M2 3h12v2H2zm0 4h12v2H2zm0 4h12v2H2z"/>${e}`;
    case 'sprint':
      return `${s}<path fill="currentColor" d="M8 2h2v2H8zm-2 3h5v2H9l2 3h3v2h-4L8 9l-2 4H4l2-5-2-1 1-2h2z"/>${e}`;
    case 'jump':
      return `${s}<path fill="currentColor" d="M7 2h2v2h2v2h2v2h-3v4H6V8H3V6h2V4h2z"/><path fill="currentColor" opacity="0.55" d="M4 13h8v2H4z"/>${e}`;
    case 'build':
      return `${s}<path fill="currentColor" d="M3 7l5-5 5 5v6H9V9H7v4H3z"/>${e}`;
    case 'rotate':
      return `${s}<path fill="currentColor" d="M8 2h4v4h-2V4H6v2H4V4h2V2zm4 8v2h-2v2H4v-4h2v2h4v-2z"/>${e}`;
    case 'cancel':
      return `${s}<path fill="currentColor" d="M3 3h2v2H3zm8 0h2v2h-2zM5 5h2v2H5zm4 0h2v2H9zM7 7h2v2H7zm-2 2h2v2H5zm4 0h2v2H9zm-6 2h2v2H3zm8 0h2v2h-2z"/>${e}`;
    case 'chop':
      return `${s}<path fill="#8c5d36" d="M4 12h2v2H4zm2-2h2v2H6zm2-2h2v2H8z"/><path fill="#cbd6e2" d="M8 3h4v2h1v3h-2V6H8z"/>${e}`;
    case 'mine':
      return `${s}<path fill="#8c5d36" d="M4 12h2v2H4zm2-2h2v2H6zm2-2h2v2H8z"/><path fill="#9fb2c7" d="M4 4h6v2h2v4h-2V6H4z"/>${e}`;
    case 'gather':
    case 'farm':
    case 'pick_fruit':
      return `${s}<path fill="#f5c28c" d="M5 7h6v6H5zm1-4h1v4H6zm2-1h1v5H8zm2 1h1v4h-1z"/>${e}`;
    case 'tent':
    case 'shelter':
      return `${s}<path fill="#e3d5af" d="M7 2h2v2h1v2h2v3h1v4H3V9h1V6h2V4h1z"/><path fill="#2c1d12" d="M6 8h4v5H6z"/>${e}`;
    case 'beacon':
    case 'interior_lantern':
      return `${s}<path fill="#66f0ff" d="M7 1h2v4H7zm-2 4h6v3H5z"/><path fill="#9eaab5" d="M5 8h6v6H5z"/>${e}`;
    case 'talk':
      return `${s}<path fill="#fff8e3" d="M2 3h12v8H7l-3 3v-3H2z"/><path fill="#32473c" d="M5 6h1v2H5zm3 0h1v2H8zm3 0h1v2h-1z"/>${e}`;
    case 'animal':
      return `${s}<path fill="#f5d5b8" d="M5 5h2v2H5zm4 0h2v2H9zm-5 3h8v4H4zm1 4h2v2H5zm4 0h2v2H9z"/>${e}`;
    case 'eat':
      return `${s}<path fill="#e05252" d="M5 5h6v1h1v5h-1v2H5v-2H4V6h1z"/><path fill="#59b86c" d="M7 3h3v2H7z"/>${e}`;
    case 'interior_exit':
      return `${s}<path fill="#e8c456" d="M3 2h6v12H3zm6 5h5v2H9zm3-2h2v6h-2z"/>${e}`;
    case 'sort':
      return `${s}<path fill="currentColor" d="M2 3h12v2H2zm2 4h8v2H4zm3 4h4v2H7z"/>${e}`;
    case 'fish':
      return `${s}<path fill="#7bc8eb" d="M4 6h6v1h2v2h-2v1H4V9H3V7h1z"/><path fill="#458cb8" d="M12 6h2v4h-2zM6 5h3v1H6zm0 5h3v1H6z"/><path fill="#1b2630" d="M5 7h1v1H5z"/>${e}`;
    case 'board_raft':
      return `${s}<path fill="#b37742" d="M2 6h12v2H2zm0 3h12v2H2z"/><path fill="#7a4e28" d="M3 5h2v7H3zm8 0h2v7h-2z"/>${e}`;
    case 'station':
      return `${s}<path fill="#9fb2c7" d="M3 4h10v3h-3v3H6V7H3z"/><path fill="#7a4e28" d="M5 10h6v4H5z"/>${e}`;
    case 'wardrobe':
      return `${s}<path fill="#b37742" d="M3 2h10v12H3z"/><path fill="#7a4e28" d="M7 2h2v12H7zm-3 5h2v2H4zm6 0h2v2h-2z"/>${e}`;
    case 'signpost':
      return `${s}<path fill="#cfa36e" d="M2 3h11v5H2z"/><path fill="#7a4e28" d="M7 8h2v6H7z"/>${e}`;
    case 'waystone':
      return `${s}<path fill="#9eaab5" d="M6 2h4v2h1v9H5V4h1z"/><path fill="#66f0ff" d="M7 5h2v5H7z"/>${e}`;
    case 'rain_barrel':
      return `${s}<path fill="#9e693b" d="M4 3h8v11H4z"/><path fill="#48a7db" d="M5 4h6v2H5z"/><path fill="#626c75" d="M4 7h8v1H4zm0 4h8v1H4z"/>${e}`;
    case 'composter':
      return `${s}<path fill="#8c5a32" d="M3 5h10v9H3z"/><path fill="#5ea34f" d="M4 4h8v2H4z"/>${e}`;
    case 'zoom':
      return `${s}<path fill="currentColor" d="M4 2h5v1h1v5H9v1H4V8H3V3h1z"/><path fill="#141a18" d="M5 4h3v3H5z"/><path fill="currentColor" d="M9 9h2v1h1v2h1v2h-2v-1h-1v-2H9z"/>${e}`;
    case 'lock':
      return `${s}<path fill="currentColor" d="M5 3h6v4H9V5H7v2H5zm-2 4h10v7H3z"/>${e}`;
    case 'CLEAR':
      return `${s}<path fill="#ffd64f" d="M6 5h4v6H6zm-1 1h6v4H5zM7 2h2v2H7zm0 10h2v2H7zM2 7h2v2H2zm10 0h2v2h-2z"/>${e}`;
    case 'CLOUDY':
    case 'FOG':
      return `${s}<path fill="#cbd6de" d="M5 5h5v2h2v1h2v4H3V8h2z"/>${e}`;
    case 'LIGHT_RAIN':
    case 'HEAVY_RAIN':
      return `${s}<path fill="#9fb4c4" d="M4 3h7v2h2v4H3V5h1z"/><path fill="#63bdf2" d="M4 11h1v3H4zm4 0h1v3H8zm3 0h1v3h-1z"/>${e}`;
    case 'STORM':
      return `${s}<path fill="#6d7f8f" d="M4 2h8v2h2v4H2V4h2z"/><path fill="#ffe066" d="M8 8h2l-2 3h2l-3 4v-3H6z"/>${e}`;
    case 'SNOWFALL':
    case 'SNOWSTORM':
      return `${s}<path fill="#d4e6f2" d="M4 3h7v2h2v4H3V5h1z"/><path fill="#ffffff" d="M4 11h2v2H4zm4 1h2v2H8zm3-1h2v2h-2z"/>${e}`;
    default:
      return `${s}<circle cx="8" cy="8" r="4" fill="currentColor"/>${e}`;
  }
}
