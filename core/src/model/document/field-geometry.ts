import { equal, isArray } from 'tsfun';


export type FieldGeometryType = 'Polygon'|'MultiPolygon'|'LineString'|'MultiLineString'|'Point'|'MultiPoint';


export interface FieldGeometry {

    type: FieldGeometryType;
    coordinates: Array<any>;
}


/**
 * @author Thomas Kleinke
 */
export module FieldGeometry {

    export function getAvailableGeometryTypes(): Array<FieldGeometryType> {

        return ['Polygon', 'MultiPolygon', 'LineString', 'MultiLineString', 'Point', 'MultiPoint'];
    }


    export function closeRings(geometry: FieldGeometry) {

        if (geometry.type === 'MultiPolygon') {
            closeMultiPolygonRings(geometry.coordinates);
        } else if (geometry.type === 'Polygon') {
            closePolygonRings(geometry.coordinates);
        }
    }

    
    export function hasZValues(geometry: FieldGeometry): boolean {

        if (!isArray(geometry.coordinates)) return false;

        return getDeepestCoordinate(geometry.coordinates)?.length === 3; 
    }


    export function isValid(geometry: FieldGeometry): boolean {

        if (!geometry) return false;
        if (!geometry.type) return false;
        if (!geometry.coordinates) return false;

        switch(geometry.type) {
            case 'Point':
                return validatePointCoordinates(geometry.coordinates);
            case 'MultiPoint':
                return validateMultiPointCoordinates(geometry.coordinates);
            case 'LineString':
                return validatePolylineCoordinates(geometry.coordinates);
            case 'MultiLineString':
                return validateMultiPolylineCoordinates(geometry.coordinates);
            case 'Polygon':
                return validatePolygonCoordinates(geometry.coordinates);
            case 'MultiPolygon':
                return validateMultiPolygonCoordinates(geometry.coordinates);
            default:
                return false;
        }
    }


    function validatePointCoordinates(coordinates: number[]): boolean {

        if (!isArray(coordinates) || coordinates.length < 2 || coordinates.length > 3) return false;
        if (isNaN(coordinates[0])) return false;
        if (isNaN(coordinates[1])) return false;
        if (coordinates.length === 3 && isNaN(coordinates[2])) return false;

        return true;
    }


    function validateMultiPointCoordinates(coordinates: number[][]): boolean {

        return isArray(coordinates)
            && coordinates.length !== 0
            && coordinates.every(validatePointCoordinates);
    }


    function validatePolylineCoordinates(coordinates: number[][]): boolean {

        return isArray(coordinates)
            && coordinates.length >= 2
            && coordinates.every(validatePointCoordinates);
    }


    function validateMultiPolylineCoordinates(coordinates: number[][][]): boolean {

        return isArray(coordinates)
            && coordinates.length !== 0
            && coordinates.every(validatePolylineCoordinates);
    }


    function validatePolygonCoordinates(coordinates: number[][][]): boolean {

        if (!isArray(coordinates) || coordinates.length === 0) return false;

        for (let i in coordinates) {
            if (!isArray(coordinates[i]) || coordinates[i].length < 3) return false;

            for (let j in coordinates[i]) {
                if (!validatePointCoordinates(coordinates[i][j])) return false;
            }
        }

        return true;
    }


    function validateMultiPolygonCoordinates(coordinates: number[][][][]): boolean {

        return isArray(coordinates)
            && coordinates.length !== 0
            && coordinates.every(validatePolygonCoordinates);
    }


    function closeMultiPolygonRings(coordinates: number[][][][]) {

        if (!isArray(coordinates)) return;

        coordinates.forEach(polygonCoordinates => closePolygonRings(polygonCoordinates));
    }


    function closePolygonRings(coordinates: number[][][]) {
        
        if (!isArray(coordinates)) return;

        for (let pathCoordinates of coordinates) {
            if (!isArray(pathCoordinates) || pathCoordinates.length < 3) continue;
            const firstCoordinate: number[] = pathCoordinates[0];
            const lastCoordinate: number[] = pathCoordinates[pathCoordinates.length - 1];
            if (!isArray(firstCoordinate) || firstCoordinate.length < 2
                    || !isArray(lastCoordinate) || lastCoordinate.length < 2) {
                continue;
            }
            if (!equal(firstCoordinate)(lastCoordinate)) {
                pathCoordinates.push(firstCoordinate.slice());
            }
        }
    }

    
    function getDeepestCoordinate(coordinates: Array<any>) {

        return Array.isArray(coordinates[0]) ? getDeepestCoordinate(coordinates[0]) : coordinates;
    }
}
