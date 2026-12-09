import { Feature, FeatureCollection, GeometryObject } from 'geojson';
import { isObject } from 'tsfun';
import { FieldDocument, FieldGeometry, Query, ObjectUtils, Datastore, FieldGeometryType, I18N } from 'idai-field-core';
import { M } from '../../components/messages/m';
import { getAsynchronousFs } from '../../services/get-asynchronous-fs';

const geojsonRewind = window.require('@mapbox/geojson-rewind');

export type GeoJsonExportResult = {
    geojsonData: string;
    skippedResourceIdentifiers: string[]
};


/**
 * @author Thomas Kleinke
 */
export module GeoJsonExporter {

    export async function performExport(datastore: Datastore, operationId: string, outputFilePath?: string,
                                        formatted: boolean = true, explodeShortDescription: boolean = false,
                                        geometryTypes?: Array<FieldGeometryType>): Promise<GeoJsonExportResult> {

        const documents: Array<FieldDocument> = await getGeometryDocuments(datastore, operationId, geometryTypes);
        const validDocuments: Array<FieldDocument> = documents.filter(document => !document.warnings?.invalidGeometry);
        const invalidDocuments: Array<FieldDocument> = documents.filter(document => document.warnings?.invalidGeometry);

        const featureCollection: FeatureCollection<GeometryObject> = createFeatureCollection(
            validDocuments, explodeShortDescription
        );
        const json: string = JSON.stringify(featureCollection, null, formatted ? 2 : undefined);

        if (outputFilePath) await writeFile(outputFilePath, json);

        return {
            geojsonData: json,
            skippedResourceIdentifiers: invalidDocuments.map(document => document.resource.identifier)
        };
    }


    async function getGeometryDocuments(datastore: Datastore, operationId: string,
                                        geometryTypes?: Array<FieldGeometryType>): Promise<Array<FieldDocument>> {

        const query: Query = createQuery(operationId);
        const result: Datastore.FindResult = await datastore.find(query);
        const documents: Array<FieldDocument> = result.documents as Array<FieldDocument>;

        return geometryTypes
            ? documents.filter(document => geometryTypes.includes(document.resource.geometry.type))
            : documents;
    }


    function createQuery(operationId: string): Query {

        const query: Query = {
            q: '',
            constraints: {
                'geometry:exist': 'KNOWN'
            }
        };

        if (operationId !== 'project') (query.constraints as any)['isRecordedIn:contain'] = operationId;

        return query;
    }


    function createFeatureCollection(documents: Array<FieldDocument>,
                                     explodeShortDescription: boolean): FeatureCollection<GeometryObject> {

        const featureCollection: FeatureCollection<GeometryObject> = {
            type: 'FeatureCollection',
            features: documents.map(document => createFeature(document, explodeShortDescription))
        };

        geojsonRewind(featureCollection);

        return featureCollection;
    }


    function createFeature(document: FieldDocument, explodeShortDescription: boolean): Feature<GeometryObject> {

        return {
            type: 'Feature',
            geometry: getGeometry(document),
            properties: getProperties(document, explodeShortDescription)
        };
    }


    async function writeFile(outputFilePath: string, json: string) {        

        try {
            await getAsynchronousFs().writeFile(outputFilePath, json);
        } catch (err) {
            console.error('Error while trying to write file: ' + outputFilePath, err);
            throw [M.EXPORT_GEOJSON_ERROR_WRITE];
        }
    }


    function getGeometry(document: FieldDocument): GeometryObject {

        const geometry: FieldGeometry = ObjectUtils.jsonClone(document.resource.geometry);
        FieldGeometry.closeRings(geometry);

        return geometry;
    }

    function getProperties(document: FieldDocument, explodeShortDescription: boolean): any {

        const properties: any = {
            identifier: document.resource.identifier,
            category: document.resource.category
        };

        addShortDescription(properties, document, explodeShortDescription);

        return properties;
    }


    function addShortDescription(properties: any, document: FieldDocument, explodeShortDescription: boolean) {

        const shortDescription: I18N.String|string = document.resource.shortDescription;
        if (!shortDescription) return;

        if (explodeShortDescription) {
            if (isObject(shortDescription)) {
                Object.keys(shortDescription).forEach(languageCode => {
                    const suffix: string = languageCode !== I18N.UNSPECIFIED_LANGUAGE
                        ? '_' + languageCode
                        : '';
                    properties['sdesc' + suffix] = shortDescription[languageCode];
                });
            } else {
                properties['sdesc'] = shortDescription;
            }
        } else {
            properties.shortDescription = shortDescription;
        }
    }
}
