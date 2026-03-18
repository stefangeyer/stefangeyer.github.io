import type { ExecutableName, Locale, ThemeName } from './types';

type CopyBundle = {
	cancelled: string;
	commandNotFound: (label: string) => string;
	currentDirectoryNotFound: string;
	demoReplay: string;
	executablePromptIntro: string;
	invalidArguments: (usage: string) => string;
	invalidLocale: string;
	invalidTheme: string;
	langChanged: (locale: Locale) => string;
	noSuchDirectory: (target: string) => string;
	noSuchFile: (target: string) => string;
	notAFile: (target: string) => string;
	notADirectory: (target: string) => string;
	notExecutable: (target: string) => string;
	contactIntentPrompt: string;
	contactChannelPrompt: string;
	contactResult: (intent: string, channel: string) => string;
	themeChanged: (theme: ThemeName) => string;
	tourStarted: string;
};

const bundles: Record<Locale, CopyBundle> = {
	en: {
		cancelled: 'Interactive session cancelled.',
		commandNotFound: (label) => `${label}: command not found`,
		currentDirectoryNotFound: 'The current directory no longer exists in this locale.',
		demoReplay: 'Replay the guided tour any time with ./bin/tour.',
		executablePromptIntro: 'Type a reply and press Enter. Use "cancel" to leave the executable.',
		invalidArguments: (usage) => `Usage: ${usage}`,
		invalidLocale: 'Usage: lang <en|de>',
		invalidTheme: 'Usage: theme <system|light|dark>',
		langChanged: (locale) => `Language changed to ${locale}.`,
		noSuchDirectory: (target) => `${target}: no such directory`,
		noSuchFile: (target) => `${target}: no such file or directory`,
		notAFile: (target) => `${target}: is a directory`,
		notADirectory: (target) => `${target}: is not a directory`,
		notExecutable: (target) => `${target}: file is not executable`,
		contactIntentPrompt: 'Why are you reaching out? (hire, collaborate, chat)',
		contactChannelPrompt: 'Preferred channel? (email, linkedin, github)',
		contactResult: (intent, channel) =>
			`Best match for "${intent}" via ${channel}: start with the links below or cat contact/channels.md for the full contact map.`,
		themeChanged: (theme) => `Theme changed to ${theme}.`,
		tourStarted:
			'Guided tour started. Control returns to you as soon as the sequence ends or you interrupt it.'
	},
	de: {
		cancelled: 'Interaktive Sitzung beendet.',
		commandNotFound: (label) => `${label}: Befehl nicht gefunden`,
		currentDirectoryNotFound: 'Das aktuelle Verzeichnis existiert in dieser Sprache nicht.',
		demoReplay: 'Die Tour kannst du jederzeit mit ./bin/tour erneut starten.',
		executablePromptIntro:
			'Antworte direkt im Prompt und bestaetige mit Enter. Mit "cancel" beendest du das Programm.',
		invalidArguments: (usage) => `Verwendung: ${usage}`,
		invalidLocale: 'Verwendung: lang <en|de>',
		invalidTheme: 'Verwendung: theme <system|light|dark>',
		langChanged: (locale) => `Sprache auf ${locale} gesetzt.`,
		noSuchDirectory: (target) => `${target}: Verzeichnis nicht gefunden`,
		noSuchFile: (target) => `${target}: Datei oder Verzeichnis nicht gefunden`,
		notAFile: (target) => `${target}: ist ein Verzeichnis`,
		notADirectory: (target) => `${target}: ist kein Verzeichnis`,
		notExecutable: (target) => `${target}: Datei ist nicht ausfuehrbar`,
		contactIntentPrompt: 'Worum geht es? (hire, collaborate, chat)',
		contactChannelPrompt: 'Bevorzugter Kanal? (email, linkedin, github)',
		contactResult: (intent, channel) =>
			`Passend fuer "${intent}" ueber ${channel}: nutze die Links unten oder oeffne contact/channels.md fuer alle Kontaktwege.`,
		themeChanged: (theme) => `Theme auf ${theme} gesetzt.`,
		tourStarted:
			'Gefuehrte Tour gestartet. Du kannst sie jederzeit unterbrechen oder nach dem Ablauf weitermachen.'
	}
};

export function getCopy(locale: Locale): CopyBundle {
	return bundles[locale];
}

export function getExecutableIntro(locale: Locale, executable: ExecutableName): string {
	const copy = getCopy(locale);

	if (executable === 'tour') {
		return `${copy.tourStarted}\n${copy.demoReplay}`;
	}

	return `${copy.executablePromptIntro}\n`;
}
