"use strict";
const assert=require("node:assert/strict");
const {featureCollection}=require("../app/topojson.js");
const topology={
  type:"Topology",
  transform:{scale:[1,1],translate:[0,0]},
  arcs:[[[0,0],[2,0],[0,2],[-2,0],[0,-2]],[[10,0],[2,0]],[[12,2],[0,-2]]],
  objects:{seats:{type:"GeometryCollection",geometries:[
    {type:"Polygon",arcs:[[0]],properties:{code_dun:"N.01",state:"Perlis"}},
    {type:"LineString",arcs:[1,~2],properties:{kind:"test"}}
  ]}}
};
const result=featureCollection(topology);
assert.equal(result.type,"FeatureCollection");
assert.equal(result.features.length,2);
assert.equal(result.features[0].properties.code_dun,"N.01");
assert.deepEqual(result.features[0].geometry.coordinates[0],[[0,0],[2,0],[2,2],[0,2],[0,0]]);
assert.deepEqual(result.features[1].geometry.coordinates,[[10,0],[12,0],[12,2]]);
const points=featureCollection({
  type:"Topology",transform:{scale:[0.5,2],translate:[100,-10]},arcs:[],
  objects:{points:{type:"GeometryCollection",geometries:[
    {type:"Point",coordinates:[2,3],properties:{name:"point"}},
    {type:"MultiPoint",coordinates:[[0,0],[4,2]],properties:{name:"multipoint"}}
  ]}}
});
assert.deepEqual(points.features[0].geometry.coordinates,[101,-4]);
assert.deepEqual(points.features[1].geometry.coordinates,[[100,-10],[102,-6]]);
const multi=featureCollection({
  type:"Topology",arcs:[[[0,0],[1,0]],[[1,0],[0,1]],[[10,10],[1,0]]],
  objects:{parts:{type:"GeometryCollection",geometries:[
    {type:"MultiLineString",arcs:[[0],[1]],properties:{}},
    {type:"MultiPolygon",arcs:[[[0,1]],[[2]]],properties:{}}
  ]}}
});
assert.equal(multi.features[0].geometry.coordinates.length,2);
assert.equal(multi.features[1].geometry.coordinates.length,2);
assert.throws(()=>featureCollection({type:"Topology",arcs:[],objects:{}}),/objects is empty/);
assert.throws(()=>featureCollection({type:"Topology",arcs:[],objects:{bad:{type:"GeometryCollection",geometries:[{type:"LineString",arcs:[[0]],properties:{}}]}}}),/arc index is not an integer/);
console.log("TopoJSON decoder tests passed.");
