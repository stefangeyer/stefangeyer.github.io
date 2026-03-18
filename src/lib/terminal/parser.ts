export interface ParsedCommand {
	command: string;
	args: string[];
}

export function parseCommand(input: string): ParsedCommand | null {
	const trimmed = input.trim();

	if (!trimmed) {
		return null;
	}

	const args: string[] = [];
	let current = '';
	let quote: '"' | "'" | null = null;

	for (let index = 0; index < trimmed.length; index += 1) {
		const character = trimmed[index];

		if (quote) {
			if (character === '\\' && index + 1 < trimmed.length) {
				current += trimmed[index + 1];
				index += 1;
				continue;
			}

			if (character === quote) {
				quote = null;
				continue;
			}

			current += character;
			continue;
		}

		if (character === '"' || character === "'") {
			quote = character;
			continue;
		}

		if (/\s/.test(character)) {
			if (current) {
				args.push(current);
				current = '';
			}
			continue;
		}

		current += character;
	}

	if (current) {
		args.push(current);
	}

	if (args.length === 0) {
		return null;
	}

	const [command, ...rest] = args;
	return { command, args: rest };
}
