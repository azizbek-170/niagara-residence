import { ArrowUpRight } from "lucide-react";

const questions = [
  "1 xonali xonadon qancha turadi?",
  "Uy qachon topshiriladi?",
  "Bo‘lib to‘lash imkoniyati bormi?",
];

export function QuickQuestions({ onSelect }: { onSelect: (question: string) => void }) {
  return (
    <ul className="suggestion-list" aria-label="Tavsiya etilgan savollar">
      {questions.map((question) => (
        <li key={question}>
          <button className="suggestion" type="button" onClick={() => onSelect(question)}>
            {question} <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
