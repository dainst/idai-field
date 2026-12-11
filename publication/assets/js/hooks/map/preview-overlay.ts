import "phoenix_html";

import { FeatureLike } from "ol/Feature.js";
import Overlay from "ol/Overlay.js";
import Map from "ol/Map.js";

import { ViewHook } from "../../../../deps/phoenix_live_view/assets/js/phoenix_live_view";
import { findFeaturesAtPixel } from "./features";

export default class PreviewOverlay {
    hook: ViewHook;
    map: Map;
    overlay: Overlay;
    projectKey: string;
    projectDraftDate: string;
    fullscreen: boolean;
    language: string;
    isPinned: boolean;
    touchMoveActive: boolean;

    constructor(
        hook: ViewHook,
        map: Map,
        container: HTMLElement,
        projectKey: string,
        projectDraftDate: string,
        language: string,
        fullscreen: boolean = false,
    ) {
        this.hook = hook;
        this.map = map;
        this.projectKey = projectKey;
        this.projectDraftDate = projectDraftDate;

        this.fullscreen = fullscreen;
        this.language = language;

        this.isPinned = false;
        this.touchMoveActive = false;

        this.overlay = new Overlay({
            element: container,
            offset: [5, 5],
        });

        this.map.addOverlay(this.overlay);

        const _this = this;
        this.map
            .getTargetElement()
            .addEventListener("pointerleave", function (e) {
                // Hides the overlay if mouse is completely off the map.
                _this.hide();
            });

        this.hide();
    }

    public update(features: FeatureLike[], coordinate: number[]) {
        const contentNode = this.overlay.getElement();

        while (contentNode.firstChild) {
            contentNode.removeChild(contentNode.firstChild);
        }

        if (features.length > 0) {
            contentNode.appendChild(this.renderPreviewList(features));

            const anchorPixel = this.map.getPixelFromCoordinate(coordinate);
            const mapSize = this.map.getSize();

            const right = anchorPixel[0] > mapSize[0] * 0.5 ? "right" : "left";
            const bottom = anchorPixel[1] > mapSize[1] * 0.5 ? "bottom" : "top";

            const offsetX = right == "right" ? -5 : 5;
            const offsetY = bottom == "bottom" ? -5 : 5;

            this.overlay.setPositioning(`${bottom}-${right}`);
            this.overlay.setOffset([offsetX, offsetY]);
            this.overlay.setPosition(coordinate);
        }
    }

    public hide() {
        this.overlay.setPosition(undefined);
        this.isPinned = false;
    }

    public mapClicked(e: any) {
        const features = findFeaturesAtPixel(e.pixel, this.map);

        if (features.length > 1) {
            this.isPinned = true;
            this.update(features, e.coordinate);
        } else if (features.length === 1) {
            const properties = features[0].getProperties();
            this.hook
                .js()
                .navigate(
                    `/projects/${this.projectKey}/${this.projectDraftDate}/${properties.uuid}`,
                );
            this.hide();
        }
    }

    public mapHover(e: any, features: FeatureLike[] = []) {
        if (this.isPinned) return;

        if (features.length == 0) {
            features = findFeaturesAtPixel(e.pixel, this.map);
        }
        this.update(features, e.coordinate);
    }

    private renderPreviewList(features: FeatureLike[]) {
        const container = document.createElement("div");

        container.classList.add("flex", "gap-0.5");

        const list = document.createElement("div");
        list.classList.add("flex", "flex-col", "gap-0.5", "overflow-y-auto");

        list.style.maxHeight = `${this.hook.el.clientHeight * 0.5}px`;

        if (features.length == 0) {
            return list;
        }

        let groupedFeatures = {}

        for (const feature of features) {
            const category = feature.getProperties().category;
            if (category in groupedFeatures) {
                groupedFeatures[category].push(feature)
            } else {
                groupedFeatures[category] = [feature]
            }
        }
        for (const key in groupedFeatures) {
            list.appendChild(this.renderPreviewGroup(groupedFeatures[key]))
        }

        container.appendChild(list);

        if (this.isPinned) {
            const closeButton = document.createElement("button");

            closeButton.classList.add(
                "cursor-pointer",
                "bg-primary",
                "hover:bg-primary-hover",
                "text-primary-inverse",
                "hover:text-primary-inverse-hover",
                "p-1",
                "border",
                "border-black",
            );

            closeButton.appendChild(document.createTextNode("x"));
            closeButton.onclick = (e) => {
                this.hide();
            };
            container.appendChild(closeButton);
        }
        return container;
    }

    private renderPreviewGroup(features: FeatureLike[]) {

        const color = features[0].getProperties().color;
        const category = features[0].getProperties().category;
        const categoryLabels = features[0].getProperties().labels;

        const groupContainer = document.createElement("div");

        groupContainer.style.maxWidth = `${this.hook.el.clientWidth * 0.5 - 10}px`;

        for (let i=0; i< features.length; i++) {
            const featureContainer = document.createElement("div")
            const isFirst = (i == 0);
            const isLast = (i == features.length - 1)

            const marginTop = isFirst ? "mt-4" : "mt-0.5"
            featureContainer.classList.add("relative", "group", marginTop)

            const backgroundContainer = document.createElement("div");
            backgroundContainer.classList.add("flex")
            if (isLast) backgroundContainer.classList.add("rounded-bl");
            backgroundContainer.style.background = `hsl(from ${color} h calc(s * 0.5) l)`
            backgroundContainer.appendChild(this.renderPreviewIcon(features[i]))


            const categoryHeadingLink = document.createElement("a");
            categoryHeadingLink.classList.add("w-full", "-top-3", "z-100", "absolute", "suppress-link-styling", "rounded-tr", "rounded-tl", "cursor-pointer")
            if(!isFirst) categoryHeadingLink.classList.add("hidden", "group-hover:block")

            categoryHeadingLink.style.background = `hsl(from ${color} h calc(s * 0.5) l)`

            const url = `/projects/search/${this.projectKey}/${this.projectDraftDate}?filters[category]=${category}`

            this.add_click_and_touch_navigation(categoryHeadingLink, url);

            const categoryHeadingText = document.createElement("div");
            categoryHeadingText.classList.add("ml-3", "font-bold", "text-sm", "pl-2", "bg-white/80", "hover:bg-white/70")
            categoryHeadingText.style.color = `hsl(from ${color} h calc(s * 0.5) l)`

            categoryHeadingText.appendChild(
                document.createTextNode(
                    `${pickTranslation(categoryLabels, this.language)}`,
                ),
            );

            categoryHeadingLink.appendChild(categoryHeadingText);
            backgroundContainer.appendChild(categoryHeadingLink)

            featureContainer.appendChild(backgroundContainer);
            groupContainer.appendChild(featureContainer);
        }
        return groupContainer;
    }

    private renderPreviewIcon(feature: FeatureLike) {
        const properties = feature.getProperties();

        const documentInfo = document.createElement("a");
        documentInfo.classList.add(
            "document-info",
            "ml-3",
            "bg-white/95",
            "hover:bg-white/80",
            "grow",
            "overflow-hidden" ,
            "text-ellipsis",
            "suppress-link-styling",
            "cursor-pointer",
            "p-3",
        );

        let documentInfoText = properties.identifier;

        documentInfo.appendChild(document.createTextNode(documentInfoText));

        let url = `/projects/${this.projectKey}/${this.projectDraftDate}/${properties.uuid}`;

        if (this.fullscreen) {
            url = `/projects/${this.projectKey}/${this.projectDraftDate}/${properties.uuid}/map`;
        }

        this.add_click_and_touch_navigation(documentInfo, url)

        if (
            properties.description &&
            Object.keys(properties.description).length > 0
        ) {
            const description = pickTranslation(properties.description, this.language);
            if (description != properties.identifier) {
                const documentDescription = document.createElement("div");
                documentDescription.classList.add("text-sm", "font-light");

                documentDescription.appendChild(
                    document.createTextNode(description),
                );

                documentInfo.appendChild(documentDescription);
            }

        }
        return documentInfo;
    }

    private add_click_and_touch_navigation(element: Element, url: string) {
        const _this = this;

        element.addEventListener("click", function (event) {
            return _this.hook.js().navigate(url);
        });

        element.addEventListener("touchmove", function (event) {
            _this.touchMoveActive = true;
        });

        element.addEventListener("touchend", function (event) {
            if (!_this.touchMoveActive) {
                // We do not want to navigate if the user swiped and let go. Only
                // navigate if there was no touchmove event registered before.
                return _this.hook.js().navigate(url);
            }
            _this.touchMoveActive = false;
        });
    }
}

function pickTranslation(options: { [key: string]: string }, selected: string) {
    if (options[selected]) return options[selected];
    if (options["en"]) return options["en"];

    return options[Object.keys(options)[0]];
}

function validFeature(feature: FeatureLike) {
    const properties = feature.getProperties();
    return (
        properties.uuid &&
        properties.identifier &&
        properties.color &&
        properties.category
    );
}
