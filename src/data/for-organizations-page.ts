/** /for-organizations/ 「担当」セクション（メンバー紹介）を表示するか */
export const forOrganizationsTeamSectionPublished = false;

/** /for-organizations/ 「企業向け演劇ワークショップ」訴求ポイント */

export type ForOrgWorkshopPoint = {
  title: string;
  body: string;
};

export const forOrganizationsWorkshopPoints: ForOrgWorkshopPoint[] = [
  {
    title: '大学講師が研修を担当',
    body: '平成音楽大学・熊本学園大学などで教壇に立つメンバーをはじめ、転回社のプロデューサー・演出家・講師が、企業研修の講師・ファシリテーターを務めます。',
  },
  {
    title: '体験で学ぶ演劇プログラム',
    body: '身体を動かすワークやグループ制作を通じ、コミュニケーションや表現力、チームの協働を現場で体感できる内容を設計します。',
  },
  {
    title: '1時間の体験から継続まで設計',
    body: '新入社員研修、チームビルディング、地域活性化、福祉施設向けなど、ご要望に合わせて単発の体験会から複数日・年間プログラムまでご提案します。',
  },
];

/** 「なぜ演劇ワークショップか？」 */
export type ForOrgWhySegment = { text: string; highlight?: boolean };

export const forOrganizationsWorkshopWhy = {
  paragraphs: [
    [
      { text: '企業研修で大切にされる' },
      { text: 'コミュニケーションやチームワーク', highlight: true },
      {
        text: 'も、資料や講義だけでは身につきにくい部分があります。相手の話を聴く、自分の考えを言葉と身体で伝える、場の空気を整える——そうした力は、実際に',
      },
      { text: '動き、試し、振り返る', highlight: true },
      { text: '時間の中で育ちます。' },
    ],
    [
      { text: '演劇ワークショップは、少し役割を変え、遊び心を持ちながら、そのプロセスを' },
      { text: '安全な場で体験する', highlight: true },
      {
        text: '時間です。舞台に立つ必要はなく、日常の業務とは距離のあるワークを通じて、普段は見えにくい',
      },
      { text: '相互理解や協働', highlight: true },
      { text: 'のヒントに気づくことができます。' },
    ],
    [
      { text: '転回社は' },
      { text: '小・中学校向けの演劇ワークショップ', highlight: true },
      { text: 'を長年実施してきたノウハウを活かし、企業・自治体向けにもプログラムを設計しています。参加者の様子を見ながら進行し、' },
      { text: '御社の目的や対象', highlight: true },
      { text: 'に合った内容をご提案します。' },
    ],
  ] satisfies ForOrgWhySegment[][],
};

export type ForOrgWorkshopExample = {
  /** 見出し（2行。自然な位置で改行） */
  titleLines: [string, string];
  body: string;
};

export const forOrganizationsWorkshopExamples: ForOrgWorkshopExample[] = [
  {
    titleLines: ['新入社員・若手向けの', 'コミュニケーション'],
    body: '初めて顔を合わせるメンバー同士が、言葉と身体を使って距離を縮めるワークショップです。',
  },
  {
    titleLines: ['営業職向けの', '発声指導'],
    body: '声の出し方や滑舌、伝わりやすい話し方を、舞台経験のある講師が実践形式でサポートします。',
  },
  {
    titleLines: ['管理職・リーダー向けの', '対話・合意形成'],
    body: '役割分担や振り返りのワークを通じ、チーム内の対話の質を高めるプログラムを設計します。',
  },
];
