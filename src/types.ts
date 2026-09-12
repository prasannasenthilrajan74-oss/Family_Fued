export interface Answer {
  id: string;
  text: string;
  points: number;
  revealed: boolean;
}

export interface QuestionRound {
  id: string;
  question: string;
  answers: Answer[]; // Up to 10 answers
}

export interface Game {
  id: string;
  name: string;
  rounds: QuestionRound[];
}

export interface Team {
  name: string;
  score: number;
}
