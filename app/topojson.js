(function(root){
  "use strict";
  function fail(message){throw new Error("Invalid TopoJSON: "+message);}
  function samePoint(a,b){return a&&b&&a.length===b.length&&a.every((value,index)=>value===b[index]);}
  function featureCollection(topology){
    if(!topology||topology.type!=="Topology")fail("expected a Topology object");
    const objects=topology.objects||{},names=Object.keys(objects);
    if(!names.length)fail("objects is empty");
    const object=objects[names[0]],rawArcs=topology.arcs;
    if(!Array.isArray(rawArcs))fail("arcs is missing");
    const transform=topology.transform;
    if(transform&&(!Array.isArray(transform.scale)||!Array.isArray(transform.translate)))fail("transform is malformed");
    const arcs=rawArcs.map((raw,index)=>{
      if(!Array.isArray(raw))fail("arc "+index+" is not an array");
      let x=0,y=0;
      return raw.map(point=>{
        if(!Array.isArray(point)||point.length<2||!Number.isFinite(Number(point[0]))||!Number.isFinite(Number(point[1])))fail("arc has an invalid coordinate");
        if(transform){x+=Number(point[0]);y+=Number(point[1]);return [x*Number(transform.scale[0])+Number(transform.translate[0]),y*Number(transform.scale[1])+Number(transform.translate[1]),...point.slice(2)];}
        return point.slice();
      });
    });
    function stitch(indices){
      if(!Array.isArray(indices))fail("arc sequence is malformed");
      const line=[];
      indices.forEach(encoded=>{
        if(!Number.isInteger(encoded))fail("arc index is not an integer");
        const index=encoded<0?~encoded:encoded;
        if(index<0||index>=arcs.length)fail("arc index is out of range");
        const arc=encoded<0?arcs[index].slice().reverse():arcs[index];
        if(line.length&&arc.length&&samePoint(line[line.length-1],arc[0]))line.push(...arc.slice(1));else line.push(...arc);
      });
      return line;
    }
    function transformPoint(point){
      if(!Array.isArray(point)||point.length<2)fail("point coordinate is malformed");
      if(!transform)return point.slice();
      return [Number(point[0])*Number(transform.scale[0])+Number(transform.translate[0]),Number(point[1])*Number(transform.scale[1])+Number(transform.translate[1]),...point.slice(2)];
    }
    function transformPoints(points){if(!Array.isArray(points))fail("point collection is malformed");return points.map(transformPoint);}
    function convertGeometry(geometry){
      if(!geometry||typeof geometry!=="object")fail("geometry is malformed");
      switch(geometry.type){
        case "Point":return {type:"Point",coordinates:transformPoint(geometry.coordinates)};
        case "MultiPoint":return {type:"MultiPoint",coordinates:transformPoints(geometry.coordinates)};
        case "LineString":return {type:"LineString",coordinates:stitch(geometry.arcs)};
        case "MultiLineString":return {type:"MultiLineString",coordinates:geometry.arcs.map(stitch)};
        case "Polygon":return {type:"Polygon",coordinates:geometry.arcs.map(stitch)};
        case "MultiPolygon":return {type:"MultiPolygon",coordinates:geometry.arcs.map(polygon=>polygon.map(stitch))};
        case "GeometryCollection":return {type:"GeometryCollection",geometries:geometry.geometries.map(convertGeometry)};
        default:fail("unsupported geometry type "+String(geometry.type));
      }
    }
    const features=[];
    function append(geometry,inheritedProperties){
      const properties=geometry.properties||inheritedProperties||{};
      if(geometry.type==="GeometryCollection"){geometry.geometries.forEach(child=>append(child,properties));return;}
      const feature={type:"Feature",properties,geometry:convertGeometry(geometry)};
      if(geometry.id!==undefined)feature.id=geometry.id;
      features.push(feature);
    }
    append(object,{});
    if(!features.length)fail("object contains no features");
    return {type:"FeatureCollection",features};
  }
  const api={featureCollection};
  if(typeof module!=="undefined"&&module.exports)module.exports=api;
  if(root)root.AtlasTopoJSON=api;
})(typeof globalThis!=="undefined"?globalThis:this);
