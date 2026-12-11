export type CompanionRepoInputName = "wayfinder" | "js-sdk" | "onebusaway-ios" | "onebusaway-android" | "onebusaway-application-modules" | "oba-java" | "maglev.wiki";
export type CompanionRepoCanonicalName = Exclude<CompanionRepoInputName, "oba-java">;
export interface CompanionRepoDefinition {
	inputName: CompanionRepoInputName;
	name: CompanionRepoCanonicalName;
	url: string;
	referenceOnly: boolean;
}

export const DEFINITIONS: Record<CompanionRepoInputName, CompanionRepoDefinition> = {
	wayfinder: { inputName: "wayfinder", name: "wayfinder", url: "https://github.com/onebusaway/wayfinder.git", referenceOnly: true },
	"js-sdk": { inputName: "js-sdk", name: "js-sdk", url: "https://github.com/onebusaway/js-sdk.git", referenceOnly: true },
	"onebusaway-ios": { inputName: "onebusaway-ios", name: "onebusaway-ios", url: "https://github.com/onebusaway/onebusaway-ios.git", referenceOnly: true },
	"onebusaway-android": { inputName: "onebusaway-android", name: "onebusaway-android", url: "https://github.com/onebusaway/onebusaway-android.git", referenceOnly: true },
	"onebusaway-application-modules": { inputName: "onebusaway-application-modules", name: "onebusaway-application-modules", url: "https://github.com/onebusaway/onebusaway-application-modules.git", referenceOnly: true },
	"oba-java": { inputName: "oba-java", name: "onebusaway-application-modules", url: "https://github.com/onebusaway/onebusaway-application-modules.git", referenceOnly: true },
	"maglev.wiki": { inputName: "maglev.wiki", name: "maglev.wiki", url: "https://github.com/onebusaway/maglev.wiki.git", referenceOnly: false },
};

export const ALL_COMPANION_REPOS: CompanionRepoInputName[] = ["wayfinder", "js-sdk", "onebusaway-ios", "onebusaway-android", "onebusaway-application-modules", "maglev.wiki"];
