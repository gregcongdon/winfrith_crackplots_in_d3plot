//////////////////////////////////////////////////////////////////////
// name: 			Max Crack Widths
// description: 	Generates User Data with Max Crack Width
// JavaScript: 		max_crack_width.js
//
// Author: 			Greg Congdon
// email: 			greg.congdon@arup.com
// Date: 			2020 June 09
// Last Modified: 	
// email: 			
// Date: 			
//
// Job: 			274606-00 Wharf Cracking
//
// USER MANUAL
//
//	1. Run script to create user data component with max crack widths
//     max crack widths = sox2*(element size) + sox3 + sox4 + sox5
//			
//
// Set to model 1
SetCurrentModel(1)

var ele_size_check = LocateUbinComponent("ele_size");
if (ele_size_check==false) {

// Select all solids
var nAllSOLID = GetNumberOf(SOLID);
var solidID = new Array();
for (e=1; e<=nAllSOLID; e++) {solidID.push(e);}

// Create UBIN components
handle_size = CreateUbinComponent("ele_size", U_SOSH, U_SCALAR, REPLACE);
handle_crack_size = CreateUbinComponent("max_crack_width", U_SOSH, U_SCALAR, REPLACE);

//var states = GetNumberOf(STATE)
//for (var state=1; state<states.length; state++)
var states = [21,37];
for (var st=0; st<states.length; st++)
{
var state = states[st];
SetCurrentState(state);

for (e=0; e<solidID.length; e++) {
    var eid = solidID[e];
    var ele_size = GetSize(eid);
    var maxCrack = GetMaxCrackWidth(eid, ele_size);

    PutUbinData(handle_size, SOLID, eid, 1, ele_size, state);
    PutUbinData(handle_crack_size, SOLID, eid, 1, maxCrack, state);
}
}
}

Message("Done.");

function GetSize(eid) {
    /*
    This function receives an array containing element topology and returns the
    average side length of the element.
    */

    var n_order = {};
    n_order[4] = [[0,1],[1,2],[2,0],[3,0],[3,1],[3,2]];
    n_order[6] = [[0,1],[1,2],[2,3],[3,0],[4,0],[4,1],[5,2],[5,3],[4,5]];
    n_order[8] = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[4,0],[5,1],[6,2],[7,3]];

    var topArray = GetTopology(SOLID, eid);
    var n_nodes = topArray.nn;
    var nids = [];
    for (var j=0; j<n_nodes; j++) {nids.push(topArray.top[j]);}

    var sides = n_order[nids.length];
    var edges = 0;
    for (var i=0; i<sides.length; i++) {
        var side = sides[i];
        var node1ID = nids[side[0]];
        var node2ID = nids[side[1]];
        edges += GetSeparation(node1ID, node2ID);
    }

    var size = edges/sides.length;
    return size
}

function GetSeparation(n1ID, n2ID) {
    /*
    This function calculates the distance between two nodes based upon nodal ID
    */

    var n1x = GetData(CX, NODE, n1ID);
    var n1y = GetData(CY, NODE, n1ID);
    var n1z = GetData(CZ, NODE, n1ID);
    var n2x = GetData(CX, NODE, n2ID);
    var n2y = GetData(CY, NODE, n2ID);
    var n2z = GetData(CZ, NODE, n2ID);

    var dx = n2x-n1x;
    var dy = n2y-n1y;
    var dz = n2z-n1z;

    var separation = Math.sqrt(dx*dx+dy*dy+dz*dz);

    return separation
}

function GetMaxCrackWidth(eid, size) {
    /*
    This function takes the element size and calculates the max smeared crack
    size by summing the max crack opening size of all 3 cracks + the
    approximate shear crack size.
    */
    
    var COD1 = GetData(SOX, SOLID, eid, 0, 3);
    var COD2 = GetData(SOX, SOLID, eid, 0, 4);
    var COD3 = GetData(SOX, SOLID, eid, 0, 5);
    var SHEAR = GetData(SOX, SOLID, eid, 0, 2);

    var crack = SHEAR*size + COD1 + COD2 + COD3;

    return crack
}