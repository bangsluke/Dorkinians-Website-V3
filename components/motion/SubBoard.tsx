/** The fourth official's board: old version off in red, new version on in green. */
export default function SubBoard({ off, on }: { off: string; on: string }) {
	return (
		<div className='mo-board' role='img' aria-label={`Version ${off} off, version ${on} on`} data-testid='sub-board'>
			<span className='mo-board-off'>
				{off} <b>▼</b>
			</span>
			<span className='mo-board-on'>
				<b>▲</b> {on}
			</span>
		</div>
	);
}
