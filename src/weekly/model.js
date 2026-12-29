// GenRank 가 적어 준 모델 이름으로 어느 AI 인지 안다. 월요일 작업(scripts/store.mjs)과 서버(api/still.js)가 같이 쓴다.
// 모델 이름은 판이 바뀔 때마다 조금씩 달라진다. 처음 보는 이름이면 앞부분만 본다.
const FAMILY = [['claude-', 'claude'], ['gemini-', 'gemini'], ['gpt-', 'chatgpt']];
export const exactAi = (ais, model) => ais.find((a) => a.model === model)?.id;
export const aiFrom = (ais, model) => exactAi(ais, model) ?? FAMILY.find(([head]) => model.startsWith(head))?.[1];
