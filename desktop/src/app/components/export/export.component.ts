import { Component, OnInit } from '@angular/core';
import { CategoryForm, Datastore, FieldDocument, Query, Labels, Document, Tree, Named, ProjectConfiguration,
    IndexFacade } from 'idai-field-core';
import { CatalogExporter, ERROR_FAILED_TO_COPY_IMAGES } from '../../components/export/catalog/catalog-exporter';
import { ERROR_NOT_ALL_IMAGES_EXCLUSIVELY_LINKED } from '../../components/export/catalog/get-export-documents';
import { CsvExporter } from '../../components/export/csv/csv-exporter';
import { CategoryCount } from '../../components/export/export-helper';
import { ExportResult, ExportRunner, InvalidField } from '../../components/export/export-runner';
import { GeoJsonExporter, GeoJsonExportResult } from '../../components/export/geojson-exporter';
import { ShapefileExporter } from './shapefile-exporter';
import { TabManager } from '../../services/tabs/tab-manager';
import { M } from '../messages/m';
import { Messages } from '../messages/messages';
import { SettingsProvider } from '../../services/settings/settings-provider';
import { ImageRelationsManager } from '../../services/image-relations-manager';
import { Menus } from '../../services/menus';
import { MenuContext } from '../../services/menu-context';
import { AppState } from '../../services/app-state';
import { AngularUtility } from '../../angular/angular-utility';

const remote = window.require('@electron/remote');


@Component({
    templateUrl: './export.html',
    host: {
        '(window:keydown)': 'onKeyDown($event)'
    },
    standalone: false
})
/**
 * @author Thomas Kleinke
 */
export class ExportComponent implements OnInit {

    public format: 'geojson'|'shapefile'|'csv'|'catalog' = 'csv';
    public initializing: boolean = false;
    public running: boolean = false;
    public operations: Array<FieldDocument> = [];
    public catalogs: Array<FieldDocument> = [];

    public categoryCounts: Array<CategoryCount> = [];
    public selectedCategory: CategoryForm|undefined = undefined;
    public selectedContext: string = 'project';
    public selectedCatalogId: string;
    public csvExportMode: 'schema'|'complete' = 'complete';
    public csvSeparator: string = ',';
    public combineHierarchicalRelations: boolean = true;
    
    public invalidFields: Array<InvalidField> = [];


    constructor(private settingsProvider: SettingsProvider,
                private messages: Messages,
                private datastore: Datastore,
                private tabManager: TabManager,
                private projectConfiguration: ProjectConfiguration,
                private menuService: Menus,
                private imageRelationsManager: ImageRelationsManager,
                private labels: Labels,
                private appState: AppState,
                private indexFacade: IndexFacade) {}


    public getDocumentLabel = (operation: FieldDocument) => Document.getLabel(
        operation, this.labels, this.projectConfiguration
    );

    public getCategoryLabel = (category: CategoryForm) => this.labels.get(category);

    public noResourcesFound = () => this.categoryCounts.length === 0 && !this.initializing;

    public noCatalogsFound = () => this.catalogs.length === 0 && !this.initializing;

    public find = (query: Query) => this.datastore.find(query);

    public showOperations = () => this.format === 'csv' ? this.csvExportMode === 'complete' : this.format !== 'catalog';

    public showCatalogs = () => this.format === 'catalog';


    async ngOnInit() {

        this.initializing = true;

        this.operations = await this.fetchOperationsAndPlaces();
        this.catalogs = await this.fetchCatalogs();
        if (this.catalogs.length > 0) this.selectedCatalogId = this.catalogs[0].resource.id;
        await this.setCategoryCounts();

        this.initializing = false;
    }


    public async setCategoryCounts() {

        this.categoryCounts = await ExportRunner.determineCategoryCounts(
            this.indexFacade,
            this.datastore,
            this.getExportContext(),
            Tree.flatten(this.projectConfiguration.getCategories())
        );

        if (this.categoryCounts.length > 0) this.selectedCategory = this.categoryCounts[0][0];
    }


    public async onKeyDown(event: KeyboardEvent) {

        if (event.key === 'Escape' && this.menuService.getContext() === MenuContext.DEFAULT) {
            await this.tabManager.openActiveTab();
        }
    }


    public isExportButtonEnabled() {

        return !this.initializing
            && !this.running
            && this.categoryCounts.length > 0
            && (this.format !== 'catalog' || this.catalogs.length > 0)
            && (this.format !== 'csv' || this.csvSeparator?.length === 1);
    }


    private getExportContext(): ExportRunner.ExportContext {

        return this.csvExportMode === 'complete' ? this.selectedContext : undefined;
    }


    public async startExport() {

        if (this.running) return;
        this.running = true;

        this.messages.removeAllMessages();
        AngularUtility.blurActiveElement();

        const filePath: string = await this.chooseFilepath();
        if (!filePath) {
            this.running = false;
            return;
        }
        
        this.appState.setRunningDataTransfer('export');

        await AngularUtility.refresh(350);

        try {
            if (this.format === 'geojson') await this.startGeojsonExport(filePath);
            else if (this.format === 'shapefile') await this.startShapefileExport(filePath);
            else if (this.format === 'csv') await this.startCsvExport(filePath);
            else if (this.format === 'catalog') await this.startCatalogExport(filePath);

            this.messages.add([M.EXPORT_SUCCESS]);
        } catch (msgWithParams) {
            this.messages.add(msgWithParams);
        }

        this.running = false;
        this.appState.setRunningDataTransfer('none');
    }


    private async startCatalogExport(filePath: string) {

        try {
            await CatalogExporter.performExport(
                this.datastore,
                this.imageRelationsManager,
                filePath,
                this.selectedCatalogId,
                this.settingsProvider.getSettings()
            );
        } catch (err) {
            if (err.length > 0 && err[0] === ERROR_NOT_ALL_IMAGES_EXCLUSIVELY_LINKED) {
                err[0] = [M.EXPORT_CATALOG_IMAGES_NOT_EXCLUSIVE_TO_CATALOG];
                throw err;
            } else if (err.length > 0 && err[0] === ERROR_FAILED_TO_COPY_IMAGES) {
                err[0] = [M.EXPORT_CATALOG_FAILED_TO_COPY_IMAGES];
                throw err;
            }
            console.error(err);
            throw [M.EXPORT_ERROR_GENERIC];
        }
    }


    private async startGeojsonExport(filePath: string) {

        const result: GeoJsonExportResult = await GeoJsonExporter.performExport(
            this.datastore,
            this.selectedContext,
            filePath
        );

        if (result.skippedResourceIdentifiers.length === 1) {
            this.messages.add([M.EXPORT_INVALID_GEOMETRIES_WARNING_SINGLE, result.skippedResourceIdentifiers[0]]);
        } else if (result.skippedResourceIdentifiers.length > 1) {
            this.messages.add([
                M.EXPORT_INVALID_GEOMETRIES_WARNING_MULTIPLE,
                result.skippedResourceIdentifiers.length.toString()
            ]);
        }
    }


    private async startShapefileExport(filePath: string) {

        const skippedResourceIdentifiers: string[] = await ShapefileExporter.performExport(
            this.datastore,
            await this.datastore.get('project'),
            filePath,
            this.selectedContext
        );

        if (skippedResourceIdentifiers.length === 1) {
            this.messages.add([M.EXPORT_INVALID_GEOMETRIES_WARNING_SINGLE, skippedResourceIdentifiers[0]]);
        } else if (skippedResourceIdentifiers.length > 1) {
            this.messages.add([
                M.EXPORT_INVALID_GEOMETRIES_WARNING_MULTIPLE,
                skippedResourceIdentifiers.length.toString()
            ]);
        }
    }


    private async startCsvExport(filePath: string) {

        if (!this.selectedCategory) return console.error('No category selected');

        try {
            const result: ExportResult = await ExportRunner.performExport(
                this.find,
                (async resourceId => (await this.datastore.get(resourceId)).resource.identifier),
                this.getExportContext(),
                this.selectedCategory,
                this.projectConfiguration
                    .getRelationsForDomainCategory(this.selectedCategory.name)
                    .map(_ => _.name),
                CsvExporter.performExport(
                    this.projectConfiguration.getProjectLanguages(),
                    this.csvSeparator,
                    this.combineHierarchicalRelations,
                    filePath
                )
            );

            this.invalidFields = result.invalidFields;
            this.showInvalidFieldsWarning();
        } catch(err) {
            console.error(err);
            throw [M.EXPORT_ERROR_GENERIC];
        }
    }


    private async chooseFilepath(): Promise<string> {

        const options: any = {
            defaultPath: this.getDefaultPath(),
            filters: [this.getFileFilter()]
        };

        const saveDialogReturnValue = await remote.dialog.showSaveDialog(remote.getCurrentWindow(), options);
        const filePath: string = saveDialogReturnValue.filePath;

        if (filePath) {
            this.appState.setFolderPath(filePath, 'export');
            return filePath;
        } else {
            return undefined;
        }
    }


    private getDefaultPath(): string {

        const folderPath: string = this.appState.getFolderPath('export');
        const fileName: string = this.getFileName();

        return folderPath
            ? folderPath + '/' + fileName
            : fileName;
    }


    private getFileName(): string {

        let fileName: string;

        if (this.format === 'catalog') {
            fileName = this.getSelectedCatalog().resource.identifier;
        } else {
            fileName = $localize `:@@export.dialog.untitled:Ohne Titel`;
        }

        if (this.format === 'csv' && this.selectedCategory) {
            fileName += '.' + this.selectedCategory.name.toLowerCase().replace(':', '+');
        }

        return fileName + '.' + this.getFileExtension();
    }


    private getFileExtension(): string {

        switch (this.format) {
            case 'csv':
                return 'csv';
            case 'shapefile':
                return 'zip';
            case 'geojson':
                return 'geojson';
            case 'catalog':
                return 'catalog';
        }
    }


    private getFileFilter(): any {

        switch (this.format) {
            case 'catalog':
                return {
                    name: $localize `:@@export.dialog.filter.catalog:Katalog`,
                    extensions: ['catalog']
                };
            case 'geojson':
                return {
                    name: $localize `:@@export.dialog.filter.geojson:GeoJSON-Datei`,
                    extensions: ['geojson', 'json']
                };
            case 'shapefile':
                return {
                    name: $localize `:@@export.dialog.filter.zip:ZIP-Archiv`,
                    extensions: ['zip']
                };
            case 'csv':
                return {
                    name: 'CSV',
                    extensions: ['csv']
                };
        }
    }


    private async fetchCatalogs(): Promise<Array<FieldDocument>> {

        try {
            return (await this.datastore.find({
                categories: ['TypeCatalog'],
                constraints: { 'project:exist': 'UNKNOWN' }
            })).documents as Array<FieldDocument>;
        } catch (msgWithParams) {
            this.messages.add(msgWithParams);
            return [];
        }
    }


    private async fetchOperationsAndPlaces(): Promise<Array<FieldDocument>> {


        const categories = this.projectConfiguration.getOverviewCategories()
            .map(Named.toName)
            .filter(name => name !== 'Operation');

        try {
            return (await this.datastore.find({
                categories: categories
            })).documents as Array<FieldDocument>;
        } catch (msgWithParams) {
            this.messages.add(msgWithParams);
            return [];
        }
    }


    private getSelectedCatalog(): FieldDocument {

        return this.catalogs.find(catalog => catalog.resource.id === this.selectedCatalogId);
    }


    private showInvalidFieldsWarning() {

        if (this.invalidFields.length === 1) {
            this.messages.add([
                M.EXPORT_CSV_WARNING_INVALID_FIELD_DATA_SINGLE,
                this.invalidFields[0].fieldName,
                this.invalidFields[0].identifier
            ]);
        } else if (this.invalidFields.length > 1) {
            this.messages.add([M.EXPORT_CSV_WARNING_INVALID_FIELD_DATA_MULTIPLE]);
        }
    }
}
