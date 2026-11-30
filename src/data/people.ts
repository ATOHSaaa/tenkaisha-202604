/** 公演・学校公演などで共通する人物（表示名＋紹介文） */

export type Person = {
  id: string;
  name: string;
  bio: string;
};

export const people = [
  {
    id: "ishida-miya",
    name: "石田みや",
    bio: "1990年熊本生まれ。転回社所属。2013年～2018年は、劇団どくんごのメンバーとして全国をテント芝居で回る。ラストツアーにも参加。2025年愛知県芸術劇場「とりで」出演。2026年劇団夏型天使、全国テントツアーに参加。テント仕込みの迫力ある声が特徴。剣道二段。",
  },
  {
    id: "oshiyama-shiho",
    name: "鴦山史歩",
    bio: "「2015 くまもと高校生演劇祭」において多数の応募作品から2本が入賞。上演審査では演出・出演をつとめ、最優秀賞・脚本賞を受賞。2016年3月に演劇ユニット「おしどりスープ」を結成。",
  },
  {
    id: "kamei-juntaro",
    name: "亀井純太郎",
    bio: "2001年、劇団第七インターチェンジを旗揚げ。2015年に芸術性及び実験性の高い作品を継続して発信できる場として転回社スタジオを設立。近年は小中学校の演劇ワークショップを、熊本県を中心に年間数百回実施。",
  },
  {
    id: "komatsuno-nozomi",
    name: "小松野希海",
    bio: "2011年、劇団四季に入団。ミュージカル「ライオンキング」、ミュージカル「赤毛のアン」全国ツアーに出演。一般社団法人転回社 代表理事。平成音楽大学専任講師。益城町復興大使。",
  },
  {
    id: "iwakiri-maiko",
    name: "岩切舞子",
    bio: "転回社ミュージカル公演ではメインピアニストを務め、作曲・編曲も担当。現在、NHK熊本児童合唱団、コールからたち、コール・カタパルトピアニスト。",
  },
] as const satisfies readonly Person[];

export type PersonId = (typeof people)[number]["id"];

const peopleById = new Map<string, Person>(
  people.map((person) => [person.id, person]),
);

export function getPerson(id: string): Person | undefined {
  return peopleById.get(id);
}

export function getPersonOrThrow(id: string): Person {
  const person = getPerson(id);
  if (!person) {
    throw new Error(`Unknown person id: ${id}`);
  }
  return person;
}

export type PersonCredit = Pick<Person, "name" | "bio">;

export function resolvePersonCredits(ids: readonly string[]): PersonCredit[] {
  return ids.map((id) => {
    const { name, bio } = getPersonOrThrow(id);
    return { name, bio };
  });
}
