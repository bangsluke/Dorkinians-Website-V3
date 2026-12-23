import type { CardContent, Tile } from "@/lib/share/cardData";

type Props = { name: string; title: string; summary: string; content: CardContent; width: number; height: number; crest: string | null };

const YELLOW = "#F9ED32";
const MUTED = "rgba(255,255,255,0.72)";
const PANEL = "rgba(255,255,255,0.09)";
const RESULT_COLOURS: Record<string, string> = { W: "#4ADE80", D: "#FACC15", L: "#F87171" };

function Tiles({ tiles, columns, wide, compact = false }: { tiles: Tile[]; columns: number; wide: boolean; compact?: boolean }) {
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
							style={{ display: "flex", flexDirection: "column", flex: 1, alignItems: "center", justifyContent: "center", background: PANEL, borderRadius: 28, padding: wide ? 6 : 12 }}>
							<div style={{ display: "flex", fontSize: compact ? 50 : wide ? 60 : 92, fontWeight: 700, color: YELLOW, lineHeight: 1.1 }}>{tile.value}</div>
							<div style={{ display: "flex", fontSize: wide ? 28 : 34, color: "#fff", textAlign: "center" }}>{tile.label}</div>
							{tile.note && <div style={{ display: "flex", fontSize: 28, color: MUTED }}>{tile.note}</div>}
						</div>
					))}
				</div>
			))}
		</div>
	);
}

function Bar({ value, unit = "", max, area, colour, width }: { value: number; unit?: string; max: number; area: number; colour: string; width: number }) {
	return (
		<div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", width }}>
			<div style={{ display: "flex", fontSize: 28, color: "#fff" }}>{`${value}${unit}`}</div>
			<div style={{ display: "flex", width: width - 6, height: Math.max(4, Math.round((value / max) * area)), background: colour, borderRadius: 6 }} />
		</div>
	);
}

function Content({ content, width, height }: { content: CardContent; width: number; height: number }) {
	const wide = width > height;
	// Tallest bar: what is left after the header, legend, labels and footer
	const barArea = height - (wide ? 480 : height > 1500 ? 980 : 760);
	const area = content.kind === "form" ? height - 420 : barArea;
	if (content.kind === "tiles") {
		const columns = wide ? (content.tiles.length > 6 ? 4 : 3) : 2;
		if (!content.headline) return <Tiles tiles={content.tiles} columns={columns} wide={wide} />;
		// Shrink a long opponent's name to keep the score on one line
		const headlineSize = Math.min(wide ? 44 : 60, Math.floor((width - 160) / (content.headline.length * 0.56)));
		return (
			<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: wide ? 10 : 24 }}>
				<div style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
					<div style={{ display: "flex", fontSize: headlineSize, fontWeight: 700, lineHeight: 1.1 }}>{content.headline}</div>
					{content.details && <div style={{ display: "flex", fontSize: wide ? 26 : 32, color: MUTED, textAlign: "center" }}>{content.details}</div>}
				</div>
				<Tiles tiles={content.tiles} columns={columns} wide={wide} compact={wide} />
			</div>
		);
	}

	if (content.kind === "versus") {
		const column = Math.floor((width - (wide ? 96 : 112) - 48) / 3);
		const nameSize = Math.min(wide ? 32 : 40, Math.floor(column / (Math.max(...content.names.map((name) => name.length)) * 0.58)));
		const cell = (text: string, colour: string, size: number) => (
			<div style={{ display: "flex", width: column, justifyContent: "center", textAlign: "center", fontSize: size, fontWeight: 700, color: colour }}>{text}</div>
		);
		return (
			<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: wide ? 8 : 16 }}>
				<div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px" }}>
					{cell(content.names[0], "#fff", nameSize)}
					{cell("v", MUTED, wide ? 28 : 34)}
					{cell(content.names[1], "#fff", nameSize)}
				</div>
				{(wide ? content.rows.slice(0, 5) : content.rows).map((row) => (
					<div key={row.label} style={{ display: "flex", flexGrow: 1, maxHeight: 150, alignItems: "center", justifyContent: "space-between", background: PANEL, borderRadius: 18, padding: "0 24px" }}>
						{cell(row.values[0], row.better === 0 ? YELLOW : "#fff", wide ? 40 : 60)}
						<div style={{ display: "flex", width: column, justifyContent: "center", fontSize: wide ? 28 : 34 }}>{row.label}</div>
						{cell(row.values[1], row.better === 1 ? YELLOW : "#fff", wide ? 40 : 60)}
					</div>
				))}
			</div>
		);
	}

	if (content.kind === "bars") {
		const max = Math.max(1, ...content.bars.flatMap((bar) => [bar.value, bar.secondary ?? 0]));
		const slot = (width - 180) / content.bars.length;
		const paired = content.bars.some((bar) => bar.secondary !== undefined);
		const barWidth = Math.min(80, paired ? slot / 2 - 2 : slot - 16);
		return (
			<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, background: PANEL, borderRadius: 28, padding: 24 }}>
				<div style={{ display: "flex", justifyContent: "center", gap: 40, fontSize: 30 }}>
					<div style={{ display: "flex", color: YELLOW }}>{content.legend[0]}</div>
					<div style={{ display: "flex", color: paired ? "#7DD3FC" : MUTED }}>{content.legend[1]}</div>
				</div>
				<div style={{ display: "flex", flexGrow: 1, alignItems: "flex-end", justifyContent: "space-around" }}>
					{content.bars.map((bar) => (
						<div key={bar.label} style={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
							<div style={{ display: "flex", alignItems: "flex-end" }}>
								<Bar value={bar.value} unit={content.unit} max={max} area={area} colour={YELLOW} width={barWidth} />
								{bar.secondary !== undefined && <Bar value={bar.secondary} max={max} area={area} colour='#7DD3FC' width={barWidth} />}
							</div>
							<div style={{ display: "flex", fontSize: 28, color: bar.note ? "#fff" : MUTED, marginTop: 8 }}>{bar.label}</div>
							{bar.note && <div style={{ display: "flex", fontSize: 28, color: MUTED }}>{bar.note}</div>}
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

	if (content.kind === "results") {
		// Two columns when wide with many rows, as there isn't the height for ten
		const split = wide && content.rows.length > 4;
		const large = !wide && content.rows.length <= 5;
		const columns = split ? [content.rows.slice(0, Math.ceil(content.rows.length / 2)), content.rows.slice(Math.ceil(content.rows.length / 2))] : [content.rows];
		const scoreWidth = (score: string) => (score.length > 6 ? 240 : 90);
		const line = (score: string) =>
			({ display: "block", width: (split ? 544 : width - 112) - 48 - 56 - scoreWidth(score), overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", lineHeight: 1.15 }) as const;
		return (
			<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: wide ? 8 : 12 }}>
				<div style={{ display: "flex", justifyContent: "center", fontSize: wide ? 30 : 44, fontWeight: 700 }}>{content.headline}</div>
				<div style={{ display: "flex", flexGrow: 1, gap: 16 }}>
					{columns.map((rows, column) => (
						<div key={column} style={{ display: "flex", flexDirection: "column", flex: 1, gap: wide ? 8 : 10 }}>
							{rows.map((row, index) => (
								<div key={index} style={{ display: "flex", flexGrow: 1, maxHeight: wide ? 64 : large ? 240 : 140, alignItems: "center", background: PANEL, borderRadius: 18, padding: "0 24px", fontSize: wide ? 28 : large ? 40 : 34 }}>
									<div style={{ display: "flex", width: 56, flexShrink: 0, fontWeight: 700, color: RESULT_COLOURS[row.result] }}>{row.result}</div>
									<div style={{ display: "flex", flexDirection: "column" }}>
										<div style={line(row.score)}>{split ? row.title.replace(" XI v ", "s v ") : row.title}</div>
										{!wide && <div style={{ ...line(row.score), fontSize: 28, color: MUTED }}>{row.detail}</div>}
									</div>
									<div style={{ display: "flex", width: scoreWidth(row.score), flexShrink: 0, whiteSpace: "nowrap", justifyContent: "flex-end", fontWeight: 700, color: YELLOW }}>{row.score}</div>
								</div>
							))}
						</div>
					))}
				</div>
			</div>
		);
	}

	const rows = wide ? content.rows.slice(0, content.tiles.length ? 2 : 5) : content.rows;
	const hidden = content.hidden === null ? 0 : content.hidden + content.rows.length - rows.length;
	const rowHeight = wide ? 56 : content.tiles.length > 0 ? 84 : Math.min(200, Math.floor((height > 1500 ? 1200 : 850) / rows.length) - 20);
	// Satori needs a fixed width to cut a long name short, so leave what the right-hand text doesn't use
	const rowFont = wide ? 28 : 34;
	const longest = (texts: (string | undefined)[]) => Math.max(0, ...texts.map((text) => text?.length ?? 0));
	const subLength = longest(rows.map((row) => row.sub));
	const detailLength = longest(rows.map((row) => row.detail));
	const detailWidth = (wide ? detailLength + subLength : Math.max(detailLength, subLength)) * rowFont * 0.5;
	const titleWidth = width - 200 - detailWidth;
	// Tall rows have room for bigger names, as long as none is cut short by it
	const titleFont = rowHeight < 110 ? rowFont : Math.max(rowFont, Math.min(48, Math.floor(titleWidth / (longest(rows.map((row) => row.title)) * 0.54))));
	return (
		<div style={{ display: "flex", flexDirection: "column", flexGrow: 1, gap: wide ? 12 : 20 }}>
			{content.tiles.length > 0 && (
				<div style={{ display: "flex", flexGrow: 1, maxHeight: Math.ceil(content.tiles.length / (wide ? 4 : 2)) * 320 }}>
					<Tiles tiles={content.tiles} columns={wide ? 4 : 2} wide={wide} />
				</div>
			)}
			{rows.map((row, index) => (
				<div key={index} style={{ display: "flex", height: rowHeight, alignItems: "center", justifyContent: "space-between", background: PANEL, borderRadius: 18, padding: "0 28px", fontSize: rowFont }}>
					<div style={{ display: "block", width: titleWidth, fontSize: titleFont, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{row.title}</div>
					<div style={{ display: "flex", flexDirection: wide ? "row-reverse" : "column", alignItems: wide ? "center" : "flex-end", gap: wide ? 16 : 0 }}>
						<div style={{ display: "flex", color: YELLOW, fontSize: row.sub && !wide ? 44 : rowFont, fontWeight: row.sub ? 700 : 400, lineHeight: 1.1 }}>{row.detail}</div>
						{row.sub && <div style={{ display: "flex", fontSize: 28, color: MUTED, lineHeight: 1.1 }}>{row.sub}</div>}
					</div>
				</div>
			))}
			{hidden > 0 && <div style={{ display: "flex", justifyContent: "center", fontSize: 28, color: MUTED }}>{`+${hidden} more`}</div>}
		</div>
	);
}

/** Drawn on the server so every device gets the same picture. Satori only supports flexbox and inline styles. */
export function ShareCardImage({ name, title, summary, content, width, height, crest }: Props) {
	const wide = width > height;
	const nameSize = Math.min(wide ? 60 : 88, Math.floor((width - (wide ? 200 : 260)) / (name.length * 0.56)));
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
					<div style={{ display: "flex", fontSize: nameSize, fontWeight: 700, lineHeight: 1.1 }}>{name}</div>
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
