"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import CockerelLoader from "@/components/motion/Cockerel";
import { step } from "@/components/motion/scenes/shared";
import { askTopics, notAsked } from "@/config-and-release/askTopics";
import { isMotionOn } from "@/lib/motion/preference";

/** Pick a topic along the top, then a question about it. A question in `hide` is left out, and so is a topic with none left. */
export function TopicPicker({ onAsk, hide = [] }: { onAsk: (question: string, card: HTMLElement) => void; hide?: readonly string[] }) {
	const [picked, setPicked] = useState(askTopics[0].topic);
	const topics = askTopics.map((t) => ({ ...t, questions: notAsked(t.questions, hide) })).filter((t) => t.questions.length > 0);
	const shown = topics.find((t) => t.topic === picked) ?? topics[0];
	if (!shown) return null;
	const { topic, questions } = shown;
	return (
		<div data-testid='topic-picker'>
			<h3 className='section-title mb-2 text-white'>Choose a topic</h3>
			<div className='pk-chips' role='group' aria-label='Topics'>
				{topics.map((t) => (
					<button key={t.topic} type='button' className='house-pill' aria-pressed={t.topic === topic} onClick={() => setPicked(t.topic)}>
						{t.topic}
					</button>
				))}
			</div>
			<div key={topic} className='pk-questions'>
				{questions.map((q, i) => (
					<button key={q} type='button' style={step(i)} data-testid={`chatbot-example-question-${i}`} onClick={(e) => onAsk(q, e.currentTarget)}>
						{q}
					</button>
				))}
			</div>
		</div>
	);
}

export type ChatTurn = {
	id: string | number;
	question: string;
	answer: string;
	/** The answer in a word or a number, if it has one. */
	value?: string | null;
	/** Charts, tables and buttons that go with it. */
	extra?: ReactNode;
};

/** Questions on the right, answers on the left. The newest question is brought to the top of the screen, so its answer lands in view. */
export function ChatThread({ turns, waiting, asked }: { turns: ChatTurn[]; waiting: { question: string; note: string } | null; /** How many have been asked since the page opened. Old conversations stay where they are. */ asked: number }) {
	const last = useRef<HTMLDivElement>(null);
	const answered = waiting === null;
	useEffect(() => {
		if (asked > 0) last.current?.scrollIntoView?.({ block: "start", behavior: isMotionOn() ? "smooth" : "auto" });
	}, [asked, answered]);
	if (turns.length === 0 && !waiting) return null;
	return (
		<div className='pk-chat' data-testid='chat-thread' aria-live='polite'>
			{turns.map((t, i) => {
				const newest = !waiting && i === turns.length - 1;
				return (
					<div key={t.id} ref={newest ? last : undefined} data-newest={(newest && asked > 0) || undefined}>
						<p className='pk-said'>{t.question}</p>
						<div className='pk-reply' data-testid={newest ? "chatbot-answer" : undefined}>
							{t.value ? <strong>{t.value}</strong> : null}
							<p>{t.answer}</p>
						</div>
						{newest ? t.extra : null}
					</div>
				);
			})}
			{waiting ? (
				<div ref={last} data-waiting>
					<p className='pk-said'>{waiting.question}</p>
					<CockerelLoader message={waiting.note} delay={300} />
				</div>
			) : null}
		</div>
	);
}

/** Where to go from this answer, or a fresh start. */
export function AskNext({ title = "Ask next", questions, onAsk, onClear }: { title?: string; questions: string[]; onAsk: (question: string, card: HTMLElement) => void; onClear?: () => void }) {
	if (questions.length === 0 && !onClear) return null;
	return (
		<div data-testid='ask-next'>
			<div className='pk-next-head'>
				{questions.length > 0 ? <h3 className='section-title text-white'>{title}</h3> : null}
				{onClear ? (
					<button type='button' className='pk-link' data-testid='chat-clear' onClick={onClear}>
						Clear conversation
					</button>
				) : null}
			</div>
			<div key={questions.join("|")} className='pk-questions' data-next>
				{questions.map((q, i) => (
					<button key={q} type='button' style={step(i)} data-testid='ask-next-question' onClick={(e) => onAsk(q, e.currentTarget)}>
						{q}
					</button>
				))}
			</div>
		</div>
	);
}
