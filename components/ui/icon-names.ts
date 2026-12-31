import type { SymbolViewProps } from 'expo-symbols';

type SFSymbol = Extract<SymbolViewProps['name'], string>;

type IconEntry = {
  ios: SFSymbol;
  /** SF Symbol for `filled`, when it differs. */
  iosFilled?: SFSymbol;
  /** Code point in Material Symbols Rounded. An icon added here must be added to assets/fonts too. */
  android: number;
};

/** Every icon in the app, by meaning. SF Symbols on iPhone, Material Symbols Rounded on Android. */
export const ICONS = {
  map: { ios: 'map.fill', android: 0xe55b }, // map
  campus: { ios: 'building.2.fill', android: 0xe7ee }, // domain
  event: { ios: 'calendar', android: 0xebcc }, // calendar_month
  grubs: { ios: 'fork.knife', android: 0xe56c }, // restaurant
  market: { ios: 'tag.fill', android: 0xf05b }, // sell
  social: { ios: 'person.2.fill', android: 0xe7ef }, // group
  search: { ios: 'magnifyingglass', android: 0xe8b6 }, // search
  layers: { ios: 'square.3.layers.3d', android: 0xe53b }, // layers
  myPosition: { ios: 'location.fill', android: 0xe569 }, // near_me
  report: { ios: 'megaphone.fill', android: 0xef49 }, // campaign
  shuttle: { ios: 'bus.fill', android: 0xe530 }, // directions_bus
  clear: { ios: 'checkmark.circle.fill', android: 0xe86c }, // check_circle
  crossing: { ios: 'tram.fill', android: 0xe570 }, // train
  closedPath: { ios: 'exclamationmark.triangle.fill', android: 0xe002 }, // warning
  car: { ios: 'car.fill', android: 0xe531 }, // directions_car
  studySpot: { ios: 'book.fill', android: 0xea19 }, // menu_book
  walk: { ios: 'figure.walk', android: 0xe536 }, // directions_walk
  ride: { ios: 'bicycle', android: 0xe52f }, // directions_bike
  straight: { ios: 'arrow.up', android: 0xe5d8 }, // arrow_upward
  back: { ios: 'chevron.left', android: 0xe5c4 }, // arrow_back
  turnLeft: { ios: 'arrow.turn.up.left', android: 0xeba6 }, // turn_left
  turnRight: { ios: 'arrow.turn.up.right', android: 0xebab }, // turn_right
  place: { ios: 'mappin', android: 0xe0c8 }, // location_on
  like: { ios: 'heart', iosFilled: 'heart.fill', android: 0xe87d }, // favorite
  photo: { ios: 'photo', android: 0xe3f4 }, // image
  send: { ios: 'arrow.up', android: 0xe163 }, // send
  time: { ios: 'clock', android: 0xe8b5 }, // schedule
  price: { ios: 'dollarsign.circle', android: 0xef63 }, // payments
  save: { ios: 'bookmark', iosFilled: 'bookmark.fill', android: 0xe866 }, // bookmark
  close: { ios: 'xmark', android: 0xe5cd }, // close
  more: { ios: 'ellipsis', android: 0xe5d4 }, // more_vert
  chat: { ios: 'bubble.left', android: 0xe0ca }, // chat_bubble
  requests: { ios: 'envelope', android: 0xe158 }, // mail
  comments: { ios: 'text.bubble', android: 0xe0b9 }, // comment
  connect: { ios: 'person.badge.plus', android: 0xe7fe }, // person_add
  public: { ios: 'globe', android: 0xe80b }, // public
  add: { ios: 'plus', android: 0xe145 }, // add
  open: { ios: 'chevron.right', android: 0xe5cc }, // chevron_right
  share: { ios: 'square.and.arrow.up', android: 0xe80d }, // share
  external: { ios: 'arrow.up.right.square', android: 0xe89e }, // open_in_new
  filter: { ios: 'line.3.horizontal.decrease', android: 0xe152 }, // filter_list
  stepFree: { ios: 'figure.roll', android: 0xe914 }, // accessible
  weatherAlert: { ios: 'cloud.bolt.fill', android: 0xebdb }, // thunderstorm
  profile: { ios: 'person.crop.circle', android: 0xe853 }, // account_circle
  edit: { ios: 'pencil', android: 0xf097 }, // edit
  delete: { ios: 'trash', android: 0xe92e }, // delete
  block: { ios: 'nosign', android: 0xe14b }, // block
  flag: { ios: 'flag', android: 0xe153 }, // flag
  keyboard: { ios: 'keyboard', android: 0xe312 }, // keyboard
  document: { ios: 'doc.text', iosFilled: 'doc.text.fill', android: 0xe873 }, // description
  question: { ios: 'questionmark.circle', iosFilled: 'questionmark.circle.fill', android: 0xe887 }, // help
  settings: { ios: 'gearshape', android: 0xe8b8 }, // settings
} as const satisfies Record<string, IconEntry>;

export type IconName = keyof typeof ICONS;

export function iconEntry(name: IconName): IconEntry {
  return ICONS[name];
}
