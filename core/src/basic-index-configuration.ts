import { Map } from 'tsfun';
import { IndexDefinition } from './index/constraint-index';
import { Query } from './model/datastore/query';
import { Resource } from './model/document/resource';


export const childrenOf = (id: Resource.Id): Query => ({
    constraints: {
        'isChildOf:contain': {
            value: id,
            searchRecursively: true
        }
    }
});


export const CHILDOF_CONTAIN = 'isChildOf:contain';
export const CHILDOF_EXIST = 'isChildOf:exist';
export const UNKNOWN = 'UNKNOWN';


export const basicIndexConfiguration: Map<IndexDefinition> = {
    'id:match': { path: 'resource.id', pathArray: ['resource', 'id'], type: 'match' },
    'identifier:match': { path: 'resource.identifier', pathArray: ['resource', 'identifier'], type: 'match' },
    'scanCode:match': { path: 'resource.scanCode', pathArray: ['resource', 'scanCode'], type: 'match' },
    'isRecordedIn:contain': { path: 'resource.relations.isRecordedIn', pathArray: ['resource', 'relations', 'isRecordedIn'], type: 'contain' },
    'isChildOf:contain': { path: 'resource.relations.isChildOf', pathArray: ['resource', 'relations', 'isChildOf'], type: 'contain', recursivelySearchable: true },
    'isChildOf:contained': { path: 'resource.relations.isChildOf', pathArray: ['resource', 'relations', 'isChildOf'], type: 'contained' },
    'isChildOf:exist': { path: 'resource.relations.isChildOf', pathArray: ['resource', 'relations', 'isChildOf'], type: 'exist' },
    'isPresentIn:contain': { path: 'resource.relations.isPresentIn', pathArray: ['resource', 'relations', 'isPresentIn'], type: 'contain' },
    'isCarriedOutOn:contain': { path: 'resource.relations.isCarriedOutOn', pathArray: ['resource', 'relations', 'isCarriedOutOn'], type: 'contain' },
    'resultsIn:contain': { path: 'resource.relations.resultsIn', pathArray: ['resource', 'relations', 'resultsIn'], type: 'contain' },
    'warnings:exist': { path: 'warnings', pathArray: ['warnings'], type: 'exist' },
    'invalidFields:exist': { path: 'warnings.invalidFields', pathArray: ['warnings', 'invalidFields'], type: 'exist' },
    'invalidFields:contain': { path: 'warnings.invalidFields', pathArray: ['warnings', 'invalidFields'], type: 'contain' },
    'missingMandatoryFields:exist': { path: 'warnings.missingMandatoryFields', pathArray: ['warnings', 'missingMandatoryFields'], type: 'exist' },
    'unconfiguredCategory:exist': { path: 'warnings.unconfiguredCategory', pathArray: ['warnings', 'unconfiguredCategory'], type: 'exist' },
    'unconfiguredFields:exist': { path: 'warnings.unconfiguredFields', pathArray: ['warnings', 'unconfiguredFields'], type: 'exist' },
    'unconfiguredFields:contain': { path: 'warnings.unconfiguredFields', pathArray: ['warnings', 'unconfiguredFields'], type: 'contain' },
    'unfulfilledConditionFields:exist': { path: 'warnings.unfulfilledConditionFields', pathArray: ['warnings', 'unfulfilledConditionFields'], type: 'exist' },
    'unfulfilledConditionFields:contain': { path: 'warnings.unfulfilledConditionFields', pathArray: ['warnings', 'unfulfilledConditionFields'], type: 'contain' },
    'unallowedCharacterFields:exist': { path: 'warnings.unallowedCharacterFields', pathArray: ['warnings', 'unallowedCharacterFields'], type: 'exist' },
    'unallowedCharacterFields:contain': { path: 'warnings.unallowedCharacterFields', pathArray: ['warnings', 'unallowedCharacterFields'], type: 'contain' },
    'outliers:exist': { path: 'warnings.outliers', pathArray: ['warnings', 'outliers'], type: 'exist' },
    'outlierValues:contain': { path: 'warnings.outliers.values', pathArray: ['warnings', 'outliers', 'values'], type: 'contain' },
    'missingRelationTargets:exist': { path: 'warnings.missingRelationTargets', pathArray: ['warnings', 'missingRelationTargets'], type: 'exist' },
    'missingRelationTargetIds:contain': { path: 'warnings.missingRelationTargets.targetIds', pathArray: ['warnings', 'missingRelationTargets', 'targetIds'], type: 'contain' },
    'invalidRelationTargets:exist': { path: 'warnings.invalidRelationTargets', pathArray: ['warnings', 'invalidRelationTargets'], type: 'exist' },
    'invalidRelationTargetIds:contain': { path: 'warnings.invalidRelationTargets.targetIds', pathArray: ['warnings', 'invalidRelationTargets', 'targetIds'], type: 'contain' },
    'missingIdentifierPrefix:exist': { path: 'warnings.missingIdentifierPrefix', pathArray: ['warnings', 'missingIdentifierPrefix'], type: 'exist' },
    'nonUniqueIdentifier:exist': { path: 'warnings.nonUniqueIdentifier', pathArray: ['warnings', 'nonUniqueIdentifier'], type: 'exist' },
    'nonUniqueQrCode:exist': { path: 'warnings.nonUniqueQrCode', pathArray: ['warnings', 'nonUniqueQrCode'], type: 'exist' },
    'resourceLimitExceeded:exist': { path: 'warnings.resourceLimitExceeded', pathArray: ['warnings', 'resourceLimitExceeded'], type: 'exist' },
    'missingOrInvalidParent:exist': { path: 'warnings.missingOrInvalidParent', pathArray: ['warnings', 'missingOrInvalidParent'], type: 'exist' },
    'invalidProcessState:exist': { path: 'warnings.invalidProcessState', pathArray: ['warnings', 'invalidProcessState'], type: 'exist' },
    'unallowedGeometryType:exist': { path: 'warnings.unallowedGeometryType', pathArray: ['warnings', 'unallowedGeometryType'], type: 'exist' },
    'invalidGeometry:exist': { path: 'warnings.invalidGeometry', pathArray: ['warnings', 'invalidGeometry'], type: 'exist' }
};
