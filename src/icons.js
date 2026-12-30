// 직접 그린 작은 그림들
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">${d}</svg>`, F = 'fill="currentColor" stroke="none"';
export const RELIC = {
  shield: { name: "낡은 방패", what: "방마다 처음 맞는 한 번을 막습니다", icon: I('<path d="M12 3 5 5.500v5.500c0 4.7 2.9 8 7 10 4.1-2 7-5.3 7-10V5.500z"/><path d="M12 3v18M5.5 10h13"/>') },
  push: { name: "무거운 어깨", what: "앞을 막은 적을 한 칸 밀며 걷습니다", icon: I('<path d="M3 12h10m-4-4 4 4-4 4"/><rect x="16" y="6" width="5" height="12" rx="1"/>') },
  stomp: { name: "쇠 장화", what: "기다리면 둘레의 적이 한 칸 밀려납니다", icon: I('<path d="M8 3h6v9l5 2.500V18H6v-4l2-2z"/><path d="M3 21h3M9 21h3M15 21h3M20.500 21h.5"/>') },
  fill: { name: "조약돌 주머니", what: "구덩이를 메우며 걷습니다", icon: I('<path d="M3 13h5v7h8v-7h5"/><circle cx="12" cy="6" r="2.300"/><circle cx="10" cy="17" r="1.500"/><circle cx="14" cy="17" r="1.500"/><path d="M12 10v3"/>') },
  decoy: { name: "허수아비", what: "붉은 칸에서 비키면 그 자리에 남아 적이 대신 노립니다", icon: I('<path d="M12 9v13M5 13h14M8 13l1 6h6l1-6"/><circle cx="12" cy="6" r="3"/><path d="M8 4h8"/>') },
  sight: { name: "수정 구슬", what: "가만히 있을 때 다음다음 박자에 맞을 칸이 보입니다", icon: I('<circle cx="12" cy="10" r="7"/><path d="M7 20h10M8.500 17l-1.500 3M15.500 17l1.500 3M9 8a3.500 3.500 0 0 1 3-2"/>') },
  rope: { name: "밧줄", what: "기둥 너머의 적과도 자리를 바꿉니다", icon: I('<path d="M4 6c5-3 7 3 3 5s-2 8 3 5 9-9 10-4-4 7-7 7"/><path d="M4 6 2.500 8.500M13 19l2.500 2"/>') },
  combo: { name: "북채", what: "한 번에 둘 이상 잡으면 자리 바꾸기가 바로 돌아옵니다", icon: I('<path d="m4 4 10 10M20 4 10 14"/><circle cx="4" cy="4" r="1.4" fill="currentColor"/><circle cx="20" cy="4" r="1.4" fill="currentColor"/><path d="M5 16c0-1.7 3.1-3 7-3s7 1.3 7 3-3.1 3-7 3-7-1.3-7-3zm0 0v2.500c0 1.7 3.1 3 7 3s7-1.3 7-3V16"/>') },
  thorn: { name: "가시 갑옷", what: "맞으면 둘레의 적이 함께 쓰러집니다", icon: I('<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.800M16.2 16.2 19 19M19 5l-2.8 2.800M7.8 16.2 5 19"/>') },
  heal: { name: "붉은 물약", what: "목숨을 하나 되찾습니다", icon: I('<path d="M9.5 3h5M10.5 3v5L6 16.500A3 3 0 0 0 8.7 21h6.600a3 3 0 0 0 2.7-4.500L13.5 8V3"/><path d="M8 15h8l1.2 2.500A2 2 0 0 1 15.3 20H8.700a2 2 0 0 1-1.9-2.500z" fill="currentColor" stroke="none"/>') },
  gold: { name: "금화", what: "200점을 얻습니다", icon: I('<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5"/>') },
};
export const SKULL = I(`<path d="M12 3a8 8 0 0 0-8 8c0 2.7 1.3 4.7 3 5.900V20h2.500v-1.800h1.300V20h2.400v-1.800h1.300V20H17v-3.100c1.7-1.2 3-3.2 3-5.900a8 8 0 0 0-8-8zM8.8 13.800a2 2 0 1 1 0-4 2 2 0 0 1 0 4zm6.4 0a2 2 0 1 1 0-4 2 2 0 0 1 0 4z" ${F} fill-rule="evenodd"/>`);
export const HEART = I(`<path d="M12 21C3.5 14.5 2.5 10.3 2.5 8.200a4.9 4.9 0 0 1 9.5-1.5 4.9 4.9 0 0 1 9.5 1.500c0 2.1-1 6.3-9.5 12.800z" ${F}/>`);
/** 방의 규칙 */
export const RULE = {
  tilt: { name: "기울어지는 방", what: "네 박자마다 모두 한 칸 미끄러집니다", icon: I('<path d="M3 17 21 9"/><path d="M12 13v7M8 20h8"/><path d="m14 5 4-1-1 4"/>') },
  press: { name: "움직이는 기둥", what: "두 박자마다 움직여 적을 으깹니다", icon: I('<path d="M4 4h7v16H4zM3 4h9M3 20h9"/><path d="M15 12h6m-2.500-3 2.500 3-2.500 3"/>') },
  crack: { name: "무너지는 다리", what: "내가 떠난 금 간 칸은 꺼집니다", icon: I('<path d="M2 9h7l1.500 3L9 15M22 9h-6l-2 3 1 3"/><path d="m11 18 .5 1M13.500 20l.5 1M9.500 21h.1"/>') },
};
export const SWAP = I('<path d="M4 9h13l-3.500-4M20 15H7l3.500 4"/>'), WAIT = I('<path d="M7 3h10M7 21h10M8 3c0 5 3.5 6 3.5 9S8 16 8 21M16 3c0 5-3.5 6-3.5 9s3.5 4 3.5 9"/>');
