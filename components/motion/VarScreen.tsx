/** The pitchside VAR monitor shown above an error message. The message itself stays with the caller. */
export default function VarScreen({ decision = "No goal" }: { decision?: string }) {
	return (
		<div className='mo-var mx-auto mb-5' aria-hidden='true' data-testid='var-screen'>
			<div className='mo-var-screen'>
				<svg viewBox='0 0 160 90' className='h-full w-full' fill='none' stroke='rgba(255,255,255,.35)' strokeWidth='1.2'>
					<rect x='0' y='0' width='160' height='90' fill='#15562b' stroke='none' />
					<path d='M0 78H160M28 78V34H132V78M54 78V58H106V78M66 34a16 12 0 0 1 28 0' />
					<path className='mo-var-line' d='M20 60 146 44' stroke='#f9ed32' strokeWidth='2' pathLength={1} />
					<circle cx='98' cy='50' r='3.4' fill='#fff' stroke='none' />
				</svg>
				<span className='mo-var-tag'>VAR</span>
				<span className='mo-var-checking'>Checking</span>
				<span className='mo-var-decision'>{decision}</span>
			</div>
			<div className='mo-var-stand' />
		</div>
	);
}
