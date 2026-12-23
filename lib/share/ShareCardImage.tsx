import type { CardContent } from "@/lib/share/cardData";

type Props = { playerName: string; title: string; summary: string; content: CardContent; width: number; height: number; crest: string | null };

const YELLOW = "#F9ED32";
const MUTED = "rgba(255,255,255,0.72)";
const PANEL = "rgba(255,255,255,0.09)";
const RESULT_COLOURS: Record<string, string> = { W: "#4ADE80", D: "#FACC15", L: "#F87171" };

function Tiles({ tiles, columns, wide }: { tiles: { label: string; value: string }[]; columns: number; wide: boolean }) {
	const gap = wide ? 16 : 24;
	const rows: (typeof tiles)[] = [];
	for (let i = 0; i < tiles.length; i += columns) rows.push(tiles.slice(i, i + columns));
	return (
		<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap }}>
			{rows.map((row, index) => (
				<div key={index} style={{ display: "flex", flexGrow: 1, gap }}>
					{row.map((tile) => (
						<div
							key={tile.label}
							style={{ display: "flex", flexDirection: "column", flex: 1, alignItems: "center", justifyContent: "center", background: PANEL, borderRadius: 28, padding: 12 }}>
							<div style={{ display: "flex", fontSize: wide ? 60 : 92, fontWeight: 700, color: YELLOW, lineHeight: 1.1 }}>{tile.value}</div>
							<div style={{ display: "flex", fontSize: wide ? 28 : 34, color: "#fff", textAlign: "center" }}>{tile.label}</div>
						</div>
					))}
				</div>
			))}
		</div>
	);
}

function Bar({ value, max, area, colour, width }: { value: number; max: number; area: number; colour: string; width: number }) {
	return (
		<div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width }}>
			<div style={{ display: "flex", fontSize: 28, color: "#fff" }}>{String(value)}</div>
			<div style={{ display: "flex", width: width - 6, height: Math.max(4, Math.round((value / max) * area)), background: colour, borderRadius: 6 }} />
		</div>
	);
}

function Content({ content, width, height }: { content: CardContent; width: number; height: number }) {
	const wide = width > height;
	// Tallest bar: what is left after the header, legend, labels and footer
	const barArea = height - (wide ? 480 : height > 1500 ? 980 : 760);
	const area = content.kind === "form" ? height - 420 : barArea;
	if (content.kind === "tiles") return <Tiles tiles={content.tiles} columns={wide ? 4 : 2} wide={wide} />;

	if (content.kind === "bars") {
		const max = Math.max(1, ...content.bars.flatMap((bar) => [bar.value, bar.secondary]));
		const slot = (width - 180) / content.bars.length;
		const barWidth = Math.min(80, slot / 2 - 2);
		return (
			<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, background: PANEL, borderRadius: 28, padding: 24 }}>
				<div style={{ display: "flex", justifyContent: "center", gap: 40, fontSize: 30 }}>
					<div style={{ display: "flex", color: YELLOW }}>{content.legend[0]}</div>
					<div style={{ display: "flex", color: "#7DD3FC" }}>{content.legend[1]}</div>
				</div>
				<div style={{ display: "flex", flexGrow: 1, alignItems: "flex-end", justifyContent: "space-around" }}>
					{content.bars.map((bar) => (
						<div key={bar.label} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div style={{ display: "flex", alignItems: "flex-end" }}>
								<Bar value={bar.value} max={max} area={area} colour={YELLOW} width={barWidth} />
								<Bar value={bar.secondary} max={max} area={area} colour='#7DD3FC' width={barWidth} />
							</div>
							<div style={{ display: "flex", fontSize: 28, color: MUTED, marginTop: 8 }}>{bar.label}</div>
						</div>
					))}
				</div>
				{content.hidden > 0 && (
					<div style={{ display: "flex", justifyContent: "center", fontSize: 28, color: MUTED, marginTop: 8 }}>{`+${content.hidden} earlier season${content.hidden === 1 ? "" : "s"}`}</div>
				)}
			</div>
		);
	}

	if (content.kind === "form") {
		if (wide) {
			return (
				<div style={{ display: "flex", flexGrow: 1, alignItems: "flex-end", justifyContent: "space-around", background: PANEL, borderRadius: 28, padding: 24 }}>
					{content.matches.map((match, index) => (
						<div key={index} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<Bar value={match.rating} max={10} area={area} colour={RESULT_COLOURS[match.result] ?? "#CBD5E1"} width={76} />
							<div style={{ display: "flex", fontSize: 28, color: MUTED, marginTop: 8 }}>{match.result || "-"}</div>
						</div>
					))}
				</div>
			);
		}
		return (
			<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: 10 }}>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 20, fontSize: 36 }}>
					Average rating
					<div style={{ display: "flex", fontSize: 72, fontWeight: 700, color: YELLOW }}>{content.average}</div>
				</div>
				{[...content.matches].reverse().map((match, index) => (
					<div key={index} style={{ display: "flex", flexGrow: 1, maxHeight: 130, alignItems: "center", background: PANEL, borderRadius: 18, padding: "0 24px", fontSize: 32 }}>
						<div style={{ display: "flex", width: 56, fontWeight: 700, color: RESULT_COLOURS[match.result] ?? "#CBD5E1" }}>{match.result || "-"}</div>
						<div style={{ display: "block", width: 480, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{match.opposition}</div>
						<div style={{ display: "flex", flexGrow: 1, fontSize: 28, color: MUTED, marginLeft: 16 }}>{match.extra}</div>
						<div style={{ display: "flex", fontSize: 40, fontWeight: 700, color: YELLOW }}>{match.rating.toFixed(1)}</div>
					</div>
				))}
			</div>
		);
	}

	const rows = wide ? content.rows.slice(0, content.tiles.length ? 2 : 4) : content.rows;
	const hidden = content.hidden + content.rows.length - rows.length;
	return (
		<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: wide ? 12 : 20 }}>
			{content.tiles.length > 0 && (
				<div style={{ display: "flex", flexGrow: 1, maxHeight: Math.ceil(content.tiles.length / (wide ? 4 : 2)) * 320 }}>
					<Tiles tiles={content.tiles} columns={wide ? 4 : 2} wide={wide} />
				</div>
			)}
			{rows.map((row, index) => (
				<div key={index} style={{ display: "flex", height: wide ? 56 : 84, alignItems: "center", justifyContent: "space-between", background: PANEL, borderRadius: 18, padding: "0 28px", fontSize: wide ? 28 : 34 }}>
					<div style={{ display: "block", width: width - 420, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.title}</div>
					<div style={{ display: "flex", color: YELLOW }}>{row.detail}</div>
				</div>
			))}
			{hidden > 0 && <div style={{ display: "flex", justifyContent: "center", fontSize: 28, color: MUTED }}>{`+${hidden} more`}</div>}
		</div>
	);
}

/** Drawn on the server so every device gets the same picture. Satori only supports flexbox and inline styles. */
export function ShareCardImage({ playerName, title, summary, content, width, height, crest }: Props) {
	const wide = width > height;
	const nameSize = Math.min(wide ? 60 : 88, Math.floor((width - (wide ? 200 : 260)) / (playerName.length * 0.56)));
	return (
		<div
			style={{
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				gap: wide ? 18 : 32,
				padding: wide ? "32px 48px 24px" : height > 1500 ? "130px 56px 150px" : "56px",
				background: "linear-gradient(160deg, #1C8841 0%, #14602f 55%, #0c3d1e 100%)",
				color: "#fff",
			}}>
			<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
				<div style={{ display: "flex", flexDirection: "column" }}>
					<div style={{ display: "flex", fontSize: nameSize, fontWeight: 700, lineHeight: 1.1 }}>{playerName}</div>
					<div style={{ display: "flex", fontSize: wide ? 32 : 44, color: YELLOW }}>{title}</div>
					<div style={{ display: "flex", fontSize: 28, color: MUTED }}>{summary}</div>
				</div>
				{/* eslint-disable-next-line @next/next/no-img-element -- rendered to a PNG, not HTML */}
				{crest && <img src={crest} alt='' width={wide ? 96 : 140} height={wide ? 96 : 140} />}
			</div>
			<Content content={content} width={width} height={height} />
			<div style={{ display: "flex", justifyContent: "center", fontSize: 28, color: MUTED }}>dorkiniansfcstats.co.uk</div>
		</div>
	);
}
