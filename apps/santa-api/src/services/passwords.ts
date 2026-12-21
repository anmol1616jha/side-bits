import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";

const WORDS = [
  "tinsel",
  "sleigh",
  "cocoa",
  "holly",
  "frosty",
  "jingle",
  "candle",
  "cookie",
  "mitten",
  "pine",
  "snowy",
  "sparkle",
  "ribbon",
  "garland",
  "merry",
  "jolly",
  "starry",
  "velvet",
  "winter",
  "comet",
  "cinnamon",
  "maple",
  "nutmeg",
  "pudding",
  "carol",
  "chimney",
  "wreath",
  "lantern",
  "icicle",
  "reindeer",
  "snowman",
  "toffee",
  "berry",
  "candy",
  "festive",
  "plum",
  "spruce",
  "sugar",
  "twinkle",
  "glitter",
  "workshop",
  "blizzard",
  "cozy",
  "flurry",
  "gingham",
  "hearth",
  "marzipan",
  "nougat",
  "parcel",
  "quilt",
  "scarf",
  "shimmer",
  "teacup",
  "tundra",
  "waffle",
  "yule",
  "zesty",
  "elfin",
  "button",
  "bauble",
];

const pick = () => WORDS[randomInt(WORDS.length)]!;

/** Easy to read out or type, e.g. "cocoa-wreath-tinsel-42". About 31 bits, plus login rate limits. */
export function generatePassword(): string {
  return `${pick()}-${pick()}-${pick()}-${randomInt(10, 100)}`;
}

const COST = 10;

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, COST);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/** A real hash to compare against when the email is unknown, so timing doesn't reveal who exists. */
export const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", COST);
