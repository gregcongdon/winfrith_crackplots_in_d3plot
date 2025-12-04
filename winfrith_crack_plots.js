//////////////////////////////////////////////////////////////////////
// name: 			Crack Plots
// description: 	Generates crack plots showing crack width and orientation
// JavaScript: 		winfrith_crack_plots.js
// memory:          1024
//
// Author: 			Greg Congdon
// email: 			greg.congdon@arup.com
// Date: 			2020 July 30
// Last Modified: 	
// email: 			
// Date: 			
//
// Job: 			
//
// Takes necessary extra history variables be MAT_WINFRITH solid elements and 
// creates plots showing crack orientation, widths, and other useful information.
// 
// Script will generate a keyword file containing shell elements which represent 
// all crack planes. Solid elements can also optionally be written. To toggle 
// solid element writing on and off, change value of writeSolids in 
// WriteKeyword().
//

// Set to model 1
var m_no = 1;
SetCurrentModel(m_no);
var m = GetModelInfo(m_no);

var states = GetNumberOf(STATE);
var state = 44; //states;
SetCurrentState(state);

var crackScale = 10;    // Multiplies actual crack width to shell thickness

// Determine whether or not to calculate solid element maximum crack width
// maxCrack = true results in max crack widths being calculated for solids
// maxCrack = false results in max crack width calculations being skipped
var maxCrack = false;
if (maxCrack == true) {
    // Create UBIN components
    handle_size = CreateUbinComponent("ele_size", U_SOSH, U_SCALAR, REPLACE);
    handle_crack_size = CreateUbinComponent("max_crack_width", U_SOSH, U_SCALAR, REPLACE);
}

// Select solids to calculate confined utilization
var nSOLID = Select(SOLID);
var nAllSOLID = GetNumberOf(SOLID);
var solidID = new Array();

for (var e=1; e<=nAllSOLID; e++) {
	if (IsSelected(SOLID, e)) {solidID.push(e);}
}

// Begin main calculation loop
var allNodes = [];
var Cracks = [];
var solid_topology = [];
for (var e=0; e<solidID.length; e++) {
    var solid = GetTopology(SOLID, solidID[e]);
    var solid_top = [];
    var nIDtemp = [];
    //Retrieve nodal data and store in allNodes array if node has not already been read and stored into array
    for (var n=0; n<solid.nn; n++ ) {
        if (contains(nIDtemp, solid.top[n])==true) {
            continue
        } else {
            var npos = solid.top[n]-1;
            if (typeof allNodes[npos] === 'undefined') {
                var newNode = GetNodes([solid.top[n]]);
                allNodes[npos] = newNode[0];
            }
            solid_top.push(allNodes[npos]);
            nIDtemp.push(solid.top[n]);
        }
    }

    var crack_obj = GetCrackData(solidID[e], allNodes, maxCrack, solid_top);    // Instantiate crack data object and read in all crack data from extra history variables 
    if (crack_obj.cracked==true) {CrackPlaneGeometry(crack_obj, solid_top);}    // Determine crack intersects on solid edges if cracks exist in the element
    CrackElements(crack_obj);                                                   // Create shell elements representing crack planes

    Cracks.push(crack_obj);                                                     // Store crack data object
    solid_topology.push(solid_top);                                             // Element topology data
}

WriteKeyword(solidID, solid_topology, Cracks, m, crackScale);                   // Write keyword containing crack shell elements and optionally selected solid elements

Message("Done");

/**
 * 
 * @param {Object} Crack Object with properties storing data for element crack results
 */
function CrackElements(Crack)
{
    /*
    This function defines shell elements to represent crack planes. This is
    accomplished by checking if each of the three cracks is open, and then, if
    the crack is open, defining shell elements which will comprise the crack
    plane. This is accomplished by first passing all node locations where the 
    crack plane intersects a solid edge and an array containing the center of 
    the element to the function CrackTopology(). This function will return the 
    order of the nodes which will comprise the crack plane shells. The crack 
    topology array is then looped over and shell data objects are generated and
    stored in the crack data object. 
    */

    var el_center = Crack.el_center;

    if (Crack.cr1.open==true) {
        var intersect = Crack.cr1.intersect;
        var sh_topo = CrackTopology(intersect, el_center);
        
        var topo_keys = Object.keys(sh_topo);
        for (var e=0; e<topo_keys.length; e++) {
            Crack.cr1.crack_geom.push(NewShell(sh_topo, topo_keys[e]));
        }
    }

    if (Crack.cr2.open==true) {
        var intersect = Crack.cr2.intersect;
        var sh_topo = CrackTopology(intersect, el_center);

        var topo_keys = Object.keys(sh_topo);
        for (var e=0; e<topo_keys.length; e++) {
            Crack.cr2.crack_geom.push(NewShell(sh_topo, topo_keys[e]));
        }
    }
    
    if (Crack.cr3.open==true) {
        var intersect = Crack.cr3.intersect;
        var sh_topo = CrackTopology(intersect, el_center);

        var topo_keys = Object.keys(sh_topo);
        for (var e=0; e<topo_keys.length; e++) {
            Crack.cr3.crack_geom.push(NewShell(sh_topo, topo_keys[e]));
        }
    }
}

/**
 * 
 * @param {Object} sh_topo This object contains edge topologies in the form of key:value pairs
 * @param {Object} topo_keys This object contains all keys in sh_topo indexed from 0:n
 * @returns {Object} Returns a new shell object
 */
function NewShell(sh_topo, topo_keys)
{
    /*
    This function instantiates new shell objects. This shell data object 
    includes the following properties:
    eid = shell element global ID
    pid = shell element part id. A part ID will be generated for all 3 cracks
    n1  = global node 1 ID
    n2  = global node 2 ID
    n3  = global node 3 ID
    n4  = global node 4 ID
    n1temp  = local node 1 ID based upon the solid edge intersect topology array
    n2temp  = local node 2 ID based upon the solid edge intersect topology array
    n3temp  = local node 3 ID based upon the solid edge intersect topology array
    n4temp  = local node 4 ID based upon the solid edge intersect topology array
    thickness = scaled crack mouth opening displacement
    */

    var n1ID = topo_keys;
    var n2ID = sh_topo[topo_keys];
    var new_sh = {};
    new_sh.eid = 0;
    new_sh.pid = 0;
    new_sh.n1 = 0;
    new_sh.n2 = 0;
    new_sh.n3 = 0;
    new_sh.n4 = 0;
    new_sh.n1temp = n1ID;
    new_sh.n2temp = n2ID;
    new_sh.n3temp = 0;
    new_sh.n4temp = 0;
    new_sh.thickness = 0.0;

   return new_sh
}

/**
 * 
 * @param {Array} intersect Array containing all intersections with solid element edges for the current crack
 * @param {Array} center Array containing the [x, y, z] coordinates of the solid element centroid
 * @returns {Object} returns object containing topology for each shell edge forming crack plane
 */
function CrackTopology(intersect, center)
{
    /*
    This function finds edges of crack plane within the solid element by looping
    over all intersect nodes and traverses around the loop by identifying the 
    largest angle between the 'next' point and the back angle from the previous
    edge. See the sketch and description below:

                          x N2
                                        x N4

                    x N3        x Center    
                                            x N1
                        
                            x N5
    The first step is that vecA is calculated as the vector to go from N1 to
    Center. The vecB is calculated from N1 to N2. The angle is then calculated
    between vecA and vecB. This calculation is then completed between nodes 3 
    to Nn (n=number of intersect nodes) and N1. The vecB which makes the largest
    non-negative angle <180 degrees will represent the new edge. In the sketched
    case above, this angle would be formed when vecB is N1 to N4. This excersize
    would then be repeated where vecA is N4 to N1 and vecB is N4 to all other
    nodes. This would be repeated until the loop is closed (last edge is N5 to
    N1).
    */

    var new_Edge = {};
    var taken_node = [];
    var nodeA = intersect[0];
    var vectA = [(nodeA[0]-center[0]),(nodeA[1]-center[1]),(nodeA[2]-center[2])];
    var nodeAid = 1;

    // Loop over all intersection nodes
    for (var e=0; e<intersect.length; e++) {
        var free_nodes = [];

        // Identify all nodes which have not yet been added to shell topology array
        for (var j=0; j<(intersect.length); j++) {
            if (contains(taken_node, j)==false) {free_nodes.push(j);}
        }

        var max_angle = 0;
        var best_node = -1;
        
        // Loop over all 'free nodes' which have not yet been added to shell topology array
        for (var j=0; j<free_nodes.length; j++) {
            var nodeBid = free_nodes[j];
            var nodeB = intersect[free_nodes[j]];
            var vectB = [(nodeA[0]-nodeB[0]),(nodeA[1]-nodeB[1]),(nodeA[2]-nodeB[2])];
            var angle = AngleBetween(vectA, vectB, false);
            if ((angle>max_angle) && (angle<180)) {
                max_angle = angle;
                best_node = nodeBid;
            }
        }

        if (best_node==-1) {
            Error("Can not identify next node in CrackTopology()");
            Exit();
        } else {
            taken_node.push(best_node);
            new_Edge[nodeAid] = best_node+1;
            var nodeB = intersect[best_node];
            var vectA = [(nodeB[0]-nodeA[0]),(nodeB[1]-nodeA[1]),(nodeB[2]-nodeA[2])];
            var nodeA = nodeB;
            var nodeAid = best_node+1;
        }
    }

    return new_Edge
}

/**
 * 
 * @param {Object} Crack_Data Object with properties storing data for element crack results
 * @param {Array} solid_nodes Array containing solid element topology containing nodal objects with nid, x, y, and z properties
 */
function CrackPlaneGeometry(Crack_Data, solid_nodes) {
    /*
    This function determines the crack plane geometries and returns plane
    geomtry as an object with properties for new crack plane node locations. 

    This is accomplished by first determining the edges coprising the solid
    element based upon the number of unique nodes in the solid element topology.
    The solid element centroid is then calculated and stored in the crack data
    object. Then, each edge on the solid element is looped over and checked for 
    intersection with each crack plane (if a crack has formed). This
    intersection check is done in two steps to ensure algorithm robustness. The
    first step is that the two edge nodes are passed to a function which
    determines that a crack intersects an edge if and only if one edge node is
    above the crack plane and one node is below. If an intersection exists, the
    coordinates of that intersection are then calculated. All points of 
    intersection are stored in a pre initialized array within the crack data 
    object.
    */

    var edges = GetEdges(solid_nodes.length);       // Determine solid element edge topology
    var el_center = nodesCentroid(solid_nodes);     // Determine solid element centroid
    Crack_Data.el_center = el_center;
    
    // Check each edge for intersection with each crack plane
    for (var e=0; e<edges.length; e++) {
        var edge = edges[e];
        var n1 = solid_nodes[edge[0]];
        var n2 = solid_nodes[edge[1]];

        // Crack 1
        if (Crack_Data.cr1.open == true) {
            var crn = [Crack_Data.cr1.vx,Crack_Data.cr1.vy,Crack_Data.cr1.vz]   // Crack plane normal
            var cross_check = CheckCrackIntersect(el_center, crn, n1, n2);      // Check for edge and crack plane intersection
            if (cross_check==true) {
                Crack_Data.cr1.intersect.push(CalcPlaneIntersect(el_center, crn, n1, n2));  // Calculate coordinates of intersection
            }
        }

        // Crack 2
        if (Crack_Data.cr2.open == true) {
            var crn = [Crack_Data.cr2.vx,Crack_Data.cr2.vy,Crack_Data.cr2.vz]   // Crack plane normal
            var cross_check = CheckCrackIntersect(el_center, crn, n1, n2);      // Check for edge and crack plane intersection
            if (cross_check==true) {
                Crack_Data.cr2.intersect.push(CalcPlaneIntersect(el_center, crn, n1, n2));  // Calculate coordinates of intersection
            }
        }

        // Crack 3
        if (Crack_Data.cr3.open == true) {
            var crn = [Crack_Data.cr3.vx,Crack_Data.cr3.vy,Crack_Data.cr3.vz]   // Crack plane normal
            var cross_check = CheckCrackIntersect(el_center, crn, n1, n2);      // Check for edge and crack plane intersection
            if (cross_check==true) {
                Crack_Data.cr3.intersect.push(CalcPlaneIntersect(el_center, crn, n1, n2));  // Calculate coordinates of intersection
            }
        }
    }
}

/**
 * 
 * @param {Array} P Point representing centroid of the element/crack plane [Px, Py, Pz]
 * @param {Array} V Normal vector for the plane [Nx, Ny, Nz]
 * @param {Object} N1 First node forming solid element edge with properties nid, x, y, and z
 * @param {Object} N2 Second node forming solid element edge with properties nid, x, y, and z
 * @returns {Boolean} Returns a value of true if edge crosses crack plane, else false
 */
function CheckCrackIntersect(P, V, N1, N2) {
    /*
    This function determines if a solid edge (defined by two nodes) crosses a 
    crack plane. An edge is found to cross the crack plane if one node lies 
    above the plane and the other node lies below the plane.

    A node is checked if it is above or below the plane by calculating the
    following:
    1.) The vector between the plane/solid element centroid
    2.) The dot product between this vector and the crack plane normal

    If the dot product is positive the node is above the crack plane.
    If the dot product is negative the node is below the crack plane.
    If the dot product is zero the node lies on the crack plane.
    */

   var n1Check = V[0]*(N1.x-P[0])+V[1]*(N1.y-P[1])+V[2]*(N1.z-P[2]);
   var n2Check = V[0]*(N2.x-P[0])+V[1]*(N2.y-P[1])+V[2]*(N2.z-P[2]);

   if (n1Check==0 || n2Check==0) {
       // One of the nodes is on the crack plane.
       var cross = true;
   } else if ((n1Check*n2Check)>0) {
       // Both nodes are above or below plane (does not cross)
       var cross = false;
   } else if ((n1Check*n2Check)<0) {
       // One node is above the plane and the other is below (crosses)
       var cross = true;
   }

   return cross
}

/**
 * 
 * @param {Array} P Point representing centroid of the element/crack plane [Px, Py, Pz]
 * @param {Array} V Normal vector for the plane [Nx, Ny, Nz]
 * @param {Object} N1 First node forming solid element edge with properties nid, x, y, and z
 * @param {Object} N2 Second node forming solid element edge with properties nid, x, y, and z
 * @returns {Array} Returns an array with the intersect point between the edge and the plane [Ix, Iy, Iz]
 */
function CalcPlaneIntersect(P, V, N1, N2) {
    /*
    This function calculates the point of intersection between a solid element 
    edge and and a crack plane. Note, this function does not verify that an 
    intersection exists as it is assumed that this has already been verified 
    using the funtion CheckCrackIntersect(). This check is based upon the
    example function intersect3D_SegmentPlane() in 
    http://geomalgorithms.com/a05-_intersect-1.html

    The line segment S, is defined as the vector representing the distance 
    between N2 and N1. Then a vector, orig, is calculated between the plane
    centroid and N1. 
    */

    var edge = [(N2.x-N1.x), (N2.y-N1.y), (N2.z-N1.z)];
    var orig = [(N1.x-P[0]), (N1.y-P[1]), (N1.z-P[2])];
    var D = DotProduct(V, edge);
    var N = -DotProduct(V, orig);
    var sI = N/D;
    
    var Intersection = [(N1.x+sI*edge[0]), (N1.y+sI*edge[1]), (N1.z+sI*edge[2])];

    return Intersection
}

/**
 * 
 * @param {Number} eid Internal solid element ID 
 * @param {Array} Nodes Array of all node objects 
 * @param {Boolean} maxCrack Flag to determine whether solid element maximum crack widths are calculated
 * @param {Array} solid_nodes Array containing ordered solid element internal Nodal IDs
 * @returns {Object} Returns an object with crack data
 */
function GetCrackData(eid, Nodes, maxCrack, solid_nodes) {
    /*
    This function retrieves preliminary information including solid element
    cracking result data from solid element extra history variables.
    */

    var Crack_Data = {};    // Primary crack data object
    Crack_Data.cr1 = {};    // 1st crack data property
    Crack_Data.cr2 = {};    // 2nd crack data property
    Crack_Data.cr3 = {};    // 3rd crack data property

    Crack_Data.cr1.open = false;    // Boolean flag identifying whether crack 1 has formed
    Crack_Data.cr2.open = false;    // Boolean flag identifying whether crack 2 has formed
    Crack_Data.cr3.open = false;    // Boolean flag identifying whether crack 3 has formed

    Crack_Data.cr1.codM = GetData(SOX, SOLID, eid, 0, 3);   // Maximum CMOD in crack 1
    Crack_Data.cr2.codM = GetData(SOX, SOLID, eid, 0, 4);   // Maximum CMOD in crack 2
    Crack_Data.cr3.codM = GetData(SOX, SOLID, eid, 0, 5);   // Maximum CMOD in crack 3

    // If tension crack 1 is open, get crack data
    if (Crack_Data.cr1.codM > 0) {
        Crack_Data.cr1.open = true;
        Crack_Data.cr1.vx = GetData(SOX, SOLID, eid, 0, 18);    // Crack normal dir1
        Crack_Data.cr1.vy = GetData(SOX, SOLID, eid, 0, 19);    // Crack normal dir2
        Crack_Data.cr1.vz = GetData(SOX, SOLID, eid, 0, 20);    // Crack normal dir3
        Crack_Data.cr1.cf = GetData(SOX, SOLID, eid, 0, 36);    // Crack Flag
        Crack_Data.cr1.codC = GetData(SOX, SOLID, eid, 0, 45);  // Current crack opening
        Crack_Data.cr1.intersect = [];                          // Array to store crossed edge nodes
        Crack_Data.cr1.crack_geom = [];                         // Array to store crack shell element geometry
    }

    // If tension crack 2 is open, get crack data
    if (Crack_Data.cr2.codM > 0) {
        Crack_Data.cr2.open = true;
        Crack_Data.cr2.vx = GetData(SOX, SOLID, eid, 0, 21);    // Crack normal dir1
        Crack_Data.cr2.vy = GetData(SOX, SOLID, eid, 0, 22);    // Crack normal dir2
        Crack_Data.cr2.vz = GetData(SOX, SOLID, eid, 0, 23);    // Crack normal dir3
        Crack_Data.cr2.cf = GetData(SOX, SOLID, eid, 0, 37);    // Crack Flag
        Crack_Data.cr2.codC = GetData(SOX, SOLID, eid, 0, 46);  // Current crack opening
        Crack_Data.cr2.intersect = [];                          // Array to store crossed edge nodes
        Crack_Data.cr2.crack_geom = [];                         // Array to store crack shell element geometry
    }

    // If tension crack 3 is open, get crack data
    if (Crack_Data.cr3.codM > 0) {
        Crack_Data.cr3.open = true;
        Crack_Data.cr3.vx = GetData(SOX, SOLID, eid, 0, 24);    // Crack normal dir1
        Crack_Data.cr3.vy = GetData(SOX, SOLID, eid, 0, 25);    // Crack normal dir2
        Crack_Data.cr3.vz = GetData(SOX, SOLID, eid, 0, 26);    // Crack normal dir3
        Crack_Data.cr3.cf = GetData(SOX, SOLID, eid, 0, 38);    // Crack Flag
        Crack_Data.cr3.codC = GetData(SOX, SOLID, eid, 0, 47);  // Current crack opening
        Crack_Data.cr3.intersect = [];                          // Array to store crossed edge nodes
        Crack_Data.cr3.crack_geom = [];                         // Array to store crack shell element geometry
    }

    if (Crack_Data.cr1.open==true || Crack_Data.cr2.open==true || Crack_Data.cr3.open==true) {
        Crack_Data.cracked = true;          // Flag to identifying whether any cracking has occured in the solid element
    } else {Crack_Data.cracked = false;}

    Crack_Data.el_center = 0.0;

    // If maximum crack width is desired, determine shear crack size and smeared max crack size
    if (maxCrack==true) {
        Crack_Data.crs = {};    // Shear crack data property
        Crack_Data.crs.strain = GetData(SOX, SOLID, eid, 0, 2); // Shear crack strain
        Crack_Data.crs.size = GetSize(solid_nodes);             // Determine average edge length of solid element
        Crack_Data.maxCrack = GetMaxCrackWidth(Crack_Data);     // Calculate the sum of shear crack opening and all tension crack openings
        Crack_Data.crs.codM = Crack_Data.maxCrack-(Crack_Data.cr1.codM+Crack_Data.cr2.codM+Crack_Data.cr3.codM);    // Determine maximum shear crack opening displacement

        PutUbinData(handle_size, SOLID, eid, 1, Crack_Data.crs.size, state);        // Store average element size as user binary data
        PutUbinData(handle_crack_size, SOLID, eid, 1, Crack_Data.maxCrack, state);  // Store maximum smeared crack width as user binary data
    }

    return Crack_Data
}

/**
 * 
 * @param {Array} topo Optional array of node internal IDs
 * @returns {Array} Returns an array of nodal objects with nid, x, y, and z properties. Array indicies are the internal NID-1.
 */
function GetNodes(topo) {
    /*
    This function returns an array of nodal data objects. Nodes can either be
    returned based upon the nodal IDs passed with topo, or for all nodes if the
    topo argument is omitted from the call to GetNodes(). 
    */

    if (typeof topo === 'undefined') {
        var nAllNode = GetNumberOf(NODE);
    } else {
        var nAllNode = topo.length;
    }

    var NODES = []
    for (var i=1; i<=nAllNode; i++) {
        var node = {};

        if (typeof topo === 'undefined') {
            node.nid = i;
        } else {
            node.nid = topo[i-1];
        }
        
        var coord = GetData(CV, NODE, node.nid);
        node.x = coord[0];
        node.y = coord[1];
        node.z = coord[2];

        NODES.push(node);
    }

    return NODES
}

/**
 * 
 * @param {Array} nodes Array of node objects comprising solid element topology.
 * @returns {Number} Returns the average edge length of the solid element.
 */
function GetSize(nodes) {
    /*
    This function receives an array containing solid element node objects and 
    returns the average side length of the element.
    */

    var sides = GetEdges(nodes.length);         // Determine solid element edge topology
    var edges = 0;

    // Loop over all solid edges comprising solid element topology
    for (var i=0; i<sides.length; i++) {
        var side = sides[i];
        var node1 = nodes[side[0]];
        var node2 = nodes[side[1]];
        edges += GetSeparation(node1, node2);   // Calculate distance between the two nodes comprising edge i
    }

    var size = edges/sides.length;
    return size
}

/**
 * 
 * @param {Object} n1 Edge node 1 nodal object with properties nid, x, y, and z. 
 * @param {Object} n2 Edge node 2 nodal object with properties nid, x, y, and z.
 * @returns {Number} Returns distance betweeen the two nodal objects.
 */
function GetSeparation(n1, n2) {
    /*
    This function calculates the distance between two nodes
    */

   var n1x = n1.x;
   var n1y = n1.y;
   var n1z = n1.z;
   var n2x = n2.x;
   var n2y = n2.y;
   var n2z = n2.z;

    var dx = n2x-n1x;
    var dy = n2y-n1y;
    var dz = n2z-n1z;

    var separation = Math.sqrt(dx*dx+dy*dy+dz*dz);

    return separation
}

/**
 * 
 * @param {Object} Crack_Data Cracking object with properties for each crack type
 * @returns {Number} Returns the maximum crack width of the element.
 */
function GetMaxCrackWidth(Crack_Data) {
    /*
    This function takes the element size and crack data to calculate the max 
    smeared crack size by summing the max crack opening size of all 3 cracks + 
    the approximate shear crack size.
    */
    
    var COD1 = Crack_Data.cr1.codM;     // Maximum crack opening displacement which has occured in crack 1 in the solid element
    var COD2 = Crack_Data.cr2.codM;     // Maximum crack opening displacement which has occured in crack 2 in the solid element
    var COD3 = Crack_Data.cr3.codM;     // Maximum crack opening displacement which has occured in crack 3 in the solid element
    var SHEAR = Crack_Data.crs.strain;  // Maximum shear/crushing strain (after compression failure surface has been reached)
    var size = Crack_Data.crs.size;

    var crack = SHEAR*size + COD1 + COD2 + COD3;

    return crack
}

/**
 * 
 * @param {Number} nn Number of nodes in solid element topology.
 * @returns {Array} Returns the topology for each solid element edge.
 */
function GetEdges(nn) {
    /*
    This function returns the topology of the solid element edges. The topology 
    array is comprised of nodal pairs which make up an edge. Note that the nn
    needs to be the number of unique nodes. GetTopology() on a 4 or 6 noded
    element will return 8 nodes including duplicated node IDs.
    */
    
   var n_order = {};
   n_order[4] = [[0,1],[1,2],[2,0],[3,0],[3,1],[3,2]];
   n_order[6] = [[0,1],[1,2],[2,3],[3,0],[4,0],[4,1],[5,2],[5,3],[4,5]];
   n_order[8] = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[4,0],[5,1],[6,2],[7,3]];

   var edge_topo = n_order[nn];

   return edge_topo
}

/**
 * 
 * @param {Array} node_objs Array of nodal objects with properties nid, x, y, and z
 * @returns {Array} Returns array representing element centroid [x, y, z]
 */
function nodesCentroid(node_objs)
{
    /*
    This function calculates the center of all nodes within the node_objs array
    */
    
    var num_nodes = node_objs.length;
    var centroid = new Array(0, 0, 0);
    for(var i=0; i<num_nodes; i++)
    {
        var coords = [node_objs[i].x, node_objs[i].y, node_objs[i].z];
        for(var j=0; j<3; j++) centroid[j] += coords[j];
    }
    for(var j=0; j<3; j++) centroid[j] /= num_nodes;
    return centroid;
}

/**
 * 
 * @param {Array} a Array containing vector a
 * @param {Array} b Array containing vector b
 * @returns {Number} Returns the dot product of vector a and vector b
 */
function DotProduct(a, b)
{
    /*
    This function calculates the dot product between vectors a and b.

    This function is based upon the maths/vector DotProduct.js module in
    git@gitlab.arup.com:ATR/oasys-ls-dyna/js_modules.git
    */

    if (a.length != b.length)
    {
        Error("Arrays different lengths in DotProduct()");
        Exit();
    }

    var dp = 0;

    for (var i=0; i<a.length; i++)
    {
        dp += a[i]*b[i];
    }

    return dp;
}

/**
 * 
 * @param {Array} solidID Array containing internal element ID of selected solid elements 
 * @param {Array} solid_top Array containing ordered nodal objects for solid element topologies
 * @param {Array} Cracks Array containing crack data objects for each solid element 
 * @param {Object} m Object with model information
 * @param {Number} crackScale Scale factor to convert from actual crack width to visualized shell width
 */
function WriteKeyword(solidID, solid_top, Cracks, m, crackScale)
{
    /*
    This function creates a keyword to file containing shell elements
    representing the crack plane intersections with the solid elements edges.
    Solid elements in the deformed condition may also be written out as well.

    The first step in this function is to initialize arrays to contain all node
    and element strings which will be written directly into the keyword as 
    lines. Next, max ID counters are created to keep track of IDs for new nodes 
    and elements. If writeSolids or writeShells is set to false, the solid or 
    shell elements will not be written into the keyword file.

    Next all solid elements are looped through to write node strings for solid 
    element topologies. Duplicate node writting is prevented by storing nodes by
    their ID in an object array. Then the solid element string is created and 
    stored similarly to the node strings. 

    After all solid elements and their nodes have had strings generated for them
    PIDs are identified for crack 1 and 2. It will be the same part IDs for all 
    crack 1 planes, regardless of solid ID or part unmber. The same is true for 
    crack 2 and 3. Then, each crack object is looped over to generate node and 
    shell strings for all crack plane elements. First the crack plane/solid 
    element centroid node is generated. This is followed by creating node 
    strings for all intersection nodes. These nodes are also mapped to the next
    available global node ID. Shell strings are then generated for each element
    comprising all crack planes which have formed in the element. Note that 
    shell element strings will consist of two lines per element, however they
    will be stored in shells array as one line separated by a \n operator.

    The final step is to then create a new keyword file and write all node,
    solid, and shell elements line by line. 
    */

    // Node and element string arrays
    var nodes = [];
    var solids = [];
    var shells = [];

    // Max ID counters
    var highestNID = [0];
    var highestPID = 0;
    var highestSoID = 0;
    var highestShID = 0;

    // Controls
    var writeSolids = true;     // false will suppress writing solid elements
    var writeShells = true;     // false will suppress writing shell elements (not recommended)

    for (var e=0; e<solid_top.length; e++) {
        // Identify nodes comprising selected solid elements
        var s_top = solid_top[e];
        for (var j=0; j<s_top.length; j++) {
            var node = s_top[j];
            var nodeCoord = [node.x, node.y, node.z];
            if (typeof nodes[node.nid] === 'undefined') {   // If node string does not yet exist, generate it
                NodeStringHelper(nodeCoord, [node.nid], nodes);
                if (highestNID[0]<node.nid) {highestNID[0]=node.nid;}   // If the node ID is higher than the previous maximum node ID, update counter
            }
        }

        // Identify solid element geometry
        // Eight node elements = eid, pid, N1, N2, N3, N4, N5, N6, N7, N8
        var sid = GetLabel(SOLID, solidID[e]);
        if (typeof solids[sid] === 'undefined') {       // Prevent creating duplicate elements
            solids[sid] = sid.toString() + ",";         // Create initial solid string
            var pid = GetPid(SOLID, solidID[e]);        // Determine element part ID
            if (highestPID<pid) {highestPID=pid;}       // Check if max PID counter needs to be updated
            solids[sid] = solids[sid] + pid.toString(); // Append element PID
            for (var j=0; j<s_top.length; j++) {        // Loop over solid element topology
                var node = s_top[j];                    
                solids[sid] = solids[sid] + "," + node.nid.toString();  // Append next nodal ID
                if ((j>=3) && (s_top.length==4)) {          // Four node elements = eid, pid, N1, N2, N3, N4, N4, N4, N4, N4
                    solids[sid] = solids[sid] + "," + node.nid.toString();
                    solids[sid] = solids[sid] + "," + node.nid.toString();
                    solids[sid] = solids[sid] + "," + node.nid.toString();
                    solids[sid] = solids[sid] + "," + node.nid.toString();
                } else if ((j>=4) && (s_top.length==6)) {   // Six node elements = eid, pid, N1, N2, N3, N4, N5, N5, N6, N6
                    solids[sid] = solids[sid] + "," + node.nid.toString();
                }
            }
            if (highestSoID<sid) {highestSoID=sid;}     // Check if max solid EID counter needs to be updated
        }
    }

    // IDentify part IDs as highest unused part IDs for each crack plane
    var crack1_pid = highestPID + 1;
    var crack2_pid = highestPID + 2;
    var crack3_pid = highestPID + 3;

    // Generate node strings for intersection between crack planes and deformed element edges
    // Associate nodeIDs to shell element topologies and generate shellIDs
    for (var e=0; e<Cracks.length; e++) {
        var Crack = Cracks[e];
        if (Crack.cracked == false) {continue}
        highestNID[0]++;
        NodeStringHelper(Crack.el_center, highestNID, nodes);       // Create centroid node
        var center_nid = highestNID[0];
        
        if (Crack.cr1.open==true) {
            var intersects = Crack.cr1.intersect;
            var node_map = NodeString(intersects, highestNID, nodes);   // Create intersect node strings and map intersect node IDs to next available NIDs
            for (var j=0; j<Crack.cr1.crack_geom.length; j++) {                         // Loop over crack shells
                highestShID++;                                                          // Identify next available shell EID
                Crack.cr1.crack_geom[j].eid = highestShID;                              // Store shell EID
                Crack.cr1.crack_geom[j].pid = crack1_pid;                               // Store crack 1 PID
                Crack.cr1.crack_geom[j].n1 = node_map[Crack.cr1.crack_geom[j].n1temp];  // Store mapped N1 ID
                Crack.cr1.crack_geom[j].n2 = node_map[Crack.cr1.crack_geom[j].n2temp];  // Store mapped N2 ID
                Crack.cr1.crack_geom[j].n3 = center_nid;                                // Store mapped centroid node ID
                Crack.cr1.crack_geom[j].n4 = center_nid;                                // Store mapped centroid node ID
                Crack.cr1.crack_geom[j].thickness = crackScale*Crack.cr1.codC;          // Determine scaled shell element thickness from current CMOD
                ShellString(Crack.cr1.crack_geom[j], shells);                           // Generate shell string
            }
        }

        if (Crack.cr2.open==true) {
            var intersects = Crack.cr2.intersect;
            var node_map = NodeString(intersects, highestNID, nodes);   // Create intersect node strings and map intersect node IDs to next available NIDs
            for (var j=0; j<Crack.cr2.crack_geom.length; j++) {                         // Loop over crack shells
                highestShID++;                                                          // Identify next available shell EID
                Crack.cr2.crack_geom[j].eid = highestShID;                              // Store shell EID
                Crack.cr2.crack_geom[j].pid = crack2_pid;                               // Store crack 2 PID
                Crack.cr2.crack_geom[j].n1 = node_map[Crack.cr2.crack_geom[j].n1temp];  // Store mapped N1 ID
                Crack.cr2.crack_geom[j].n2 = node_map[Crack.cr2.crack_geom[j].n2temp];  // Store mapped N2 ID
                Crack.cr2.crack_geom[j].n3 = center_nid;                                // Store mapped centroid node ID
                Crack.cr2.crack_geom[j].n4 = center_nid;                                // Store mapped centroid node ID
                Crack.cr2.crack_geom[j].thickness = crackScale*Crack.cr2.codC;          // Determine scaled shell element thickness from current CMOD
                ShellString(Crack.cr2.crack_geom[j], shells);                           // Generate shell string
            }
        }

        if (Crack.cr3.open==true) {
            var intersects = Crack.cr3.intersect;
            var node_map = NodeString(intersects, highestNID, nodes);   // Create intersect node strings and map intersect node IDs to next available NIDs
            for (var j=0; j<Crack.cr3.crack_geom.length; j++) {                         // Loop over crack shells
                highestShID++;                                                          // Identify next available shell EID
                Crack.cr3.crack_geom[j].eid = highestShID;                              // Store shell EID
                Crack.cr3.crack_geom[j].pid = crack3_pid;                               // Store crack 3 PID
                Crack.cr3.crack_geom[j].n1 = node_map[Crack.cr3.crack_geom[j].n1temp];  // Store mapped N1 ID
                Crack.cr3.crack_geom[j].n2 = node_map[Crack.cr3.crack_geom[j].n2temp];  // Store mapped N2 ID
                Crack.cr3.crack_geom[j].n3 = center_nid;                                // Store mapped centroid node ID
                Crack.cr3.crack_geom[j].n4 = center_nid;                                // Store mapped centroid node ID
                Crack.cr3.crack_geom[j].thickness = crackScale*Crack.cr3.codC;          // Determine scaled shell element thickness from current CMOD
                ShellString(Crack.cr3.crack_geom[j], shells);                           // Generate shell string
            }
        }
    }

    var finc = m.ptf_name.substr(0,m.ptf_name.lastIndexOf("\\")) + "\\";                // Determine pathway to new keyword file
    var num = 1;                                                                        // Determine seed file number
    var froot = "crack_intersections_";
    // Increment until unique appendage found e.g. 001, 002, 003, ...
    while (File.Exists(finc + "\\" + froot + FixedZeros(num, 3) + ".key")) num++;
    var fname = finc + "\\" + froot + FixedZeros(num, 3) + ".key";
    var f = new File(fname, File.WRITE);

    // Start writing keyword file
    f.Writeln("*KEYWORD");
    f.Writeln("$");
    f.Writeln("$ Keyword written using D3Plot Script winfrith_crack_plots.js");
    f.Writeln("$");
    f.Writeln("$");
    f.Writeln("$");
    f.Writeln("*NODE");

    // Write all node strings
    nodes.forEach(function(item, index, array) {
        f.Writeln(item);
    })

    // Write all solid element strings unless writing is supressed
    if (writeSolids==true) {
        f.Writeln("$");
        f.Writeln("$");
        f.Writeln("$");
        f.Writeln("*ELEMENT_SOLID");
        solids.forEach(function(item, index, array) {
            f.Writeln(item);
        })
    }

    // Write all shell element strings unless writing is supressed
    if (writeShells==true) {
        f.Writeln("$");
        f.Writeln("$");
        f.Writeln("$");
        f.Writeln("*ELEMENT_SHELL_THICKNESS");
        shells.forEach(function(item, index, array) {
            f.Writeln(item);
        })
    }

    f.Writeln("$");
    f.Writeln("$");
    f.Writeln("$");
    f.Writeln("*END");
    f.Close();
}

/**
 * 
 * @param {Array} intersects Array containing all intersection points between solid element edges and crack plane
 * @param {Number} highestNID Current highest NID in model
 * @param {Array} nodes Array containing all node strings to be written in model
 * @returns {Object} Returns an object containing a map between global and local crack node numbering. 
 */
function NodeString(intersects, highestNID, nodes)
{
    /*
    This function generates node strings by calling NodeStringHelper() and maps
    solid element local node IDs to global NIDs.
    */

    var node_map = {};
    for (var j=0; j<intersects.length; j++) {
        highestNID[0]++;
        nodes[highestNID[0]] = highestNID[0].toString();
        var intersect = intersects[j];  // All nodes at crack plane intersection with solid element edges 
        NodeStringHelper(intersect, highestNID, nodes)
        node_map[j+1] = highestNID[0];  // Building an array with a map between local node IDs and global NIDs
    }

    return node_map
}

/**
 * 
 * @param {Array} intersect Array containing [x, y, z] coordinates of a node
 * @param {Number} highestNID Current highest NID in model
 * @param {Array} nodes Array containing all node strings to be written in model
 */
function NodeStringHelper(intersect, highestNID, nodes)
{
    /*
    This function generates node strings to be written to keyword file. Node
    coordinates are rounds to the seventh decimal place.
    node format = nid, x, y, z, 0, 0

    All node strings are appended to the nodes array passed to this function.
    */

    nodes[highestNID[0]] = highestNID[0].toString();
    nodes[highestNID[0]] = nodes[highestNID[0]] + "," + intersect[0].toFixed(7);
    nodes[highestNID[0]] = nodes[highestNID[0]] + "," + intersect[1].toFixed(7);
    nodes[highestNID[0]] = nodes[highestNID[0]] + "," + intersect[2].toFixed(7);
    nodes[highestNID[0]] = nodes[highestNID[0]] + ",0,0";
}

/**
 * 
 * @param {Object} sh_obj Object contains properties eid, pid, n1, n2, n3, and n4 for shell definition
 * @param {Object} shells Object contains all shell element strings
 */
function ShellString(sh_obj, shells)
{
    /*
    This function converts a shell object into shell strings. All shell elements
    are stored in the shells element array passed to this function.
    
    Shell format:
    eid, pid, n1, n2, n3, n4
    t1, t2, t3, t4, 0.0

    For three noded shells; n3 = n4
    */
    
    var shell = sh_obj.eid.toString() + "," + sh_obj.pid.toString() + ",";
    shell = shell + sh_obj.n1.toString() + ",";
    shell = shell + sh_obj.n2.toString() + ",";
    shell = shell + sh_obj.n3.toString() + ",";
    shell = shell + sh_obj.n4.toString() + "\n";

    var thick = sh_obj.thickness.toExponential(4);
    
    shell = shell + thick + ",";
    shell = shell + thick + ",";
    shell = shell + thick + ",";
    shell = shell + thick + ",0.0";
    
    shells[sh_obj.eid] = shell;
}

/**
 * 
 * @param {Array} u Point 1 [ux, uy, uz]
 * @param {Array} v Point 2 [vx, vy, vz]
 * @returns {Number} Returns the scalar distance between points u and v.
 */
function Distance(u, v)
{
    /*
    This function calculates the distance between two nodes, u and v.
    L = SQRT ((v0-u0)^2 + (v1-u1)^2 + ... + (vn-un)^2)
    */
    
   if(u.length != v.length)
   {
       Error("Arrays are of unequal length in Distance()");
       Exit();
   }

    var w = 0.0;

    for (var e=0; e<u.length; e++) {
        w = w + Math.pow((v[e]-u[e]), 2);
    }

    var distance = Math.sqrt(w);

    return distance
}

/**
 * 
 * @param {Number} val Number to be zero padded.
 * @param {Number} width Number indicating precision of number string (ex: 3 --> 001)
 * @returns {String} Returns number string to increment file name/number
 */
function FixedZeros(val, width) {
    /*
    This function returns a zero padded number string.
    */

    var power = Math.pow(10, width);
    // power is one greater than max integer accommodated by width
    if (val >= power) {
        Error("Error in function FixedZeros: value " + val + " too large for specified width of " + width + ".");
        Exit();
    }
    var check = 1;
    while (val >= check) check *= 10; //increase "check" until it is bigger than "val"
    if (check == power) return val.toString(); //if check now equals power, val completely fills width - return as string
    else //pad with zeros
    {
        var zeros = "0";
        while (Math.LOG10E * (Math.log(power) - Math.log(check)) > zeros.length) zeros = zeros + "0"; //calculate the correct number of zeros
        return (zeros + val);
    }
}

/**
 * 
 * @param {Array} a Array ro be searched for item 'obj'
 * @param {any} obj Entry to bo compared against each item in 'a'
 * @returns {Boolean} Returns true if 'a' contains 'obj'; false otherwise
 */
function contains(a, obj) {
    /*
    This function checks if the Array a contains item obj.
    */

    var i = a.length;
    while (i--) {
       if (a[i] === obj) {
           return true;
       }
    }
    return false;
}

/**
 * 
 * @param {Array} a Array containing 2D or 3D components for first vector
 * @param {Array} b Array containing 2D or 3D components for second vector
 * @param {Boolean} units Optional argument specifying angle units; true or undefined for radians; false for degrees
 * @returns {Number} Returns angle between vector a and vector b
 */
function AngleBetween(a, b, units) //function that calculates the angle between two 2D or 3D vectors "a" and "b".
{
    /*
    This function calculates the angle between vectors a and b. Depending on the
    input of units, the angle returned may be in either radians or degrees.

    This function is based upon the maths/vector AngleBetween.js module in
    git@gitlab.arup.com:ATR/oasys-ls-dyna/js_modules.git
    */

    if(a.length > 3 || a.length < 2 || b.length > 3 || b.length < 2)
    {
        Error("Arrays are incorrect length in AngleBetween");
        Exit();
    }
    if(a.length != b.length)
    {
        Error("Arrays are of unequal length in AngleBetween");
        Exit();
    }

    var angle;
    var dot_prod = 0;
    var mag_a = 0;
    var mag_b = 0;
    for(var i=0; i<a.length; i++)
    {
        dot_prod += a[i]*b[i];
        mag_a += a[i]*a[i];
        mag_b += b[i]*b[i];
    }
    mag_a = Math.sqrt(mag_a);
    mag_b = Math.sqrt(mag_b);

    var ratio = dot_prod / (mag_a*mag_b);
    if(ratio > 1) ratio = 1;
    if(ratio < -1) ratio = -1;

    if(units == undefined || units == true) angle = Math.abs(Math.acos(ratio));
    else if(units == false) angle = 180/Math.PI*Math.abs(Math.acos(ratio));
    else
    {
        Error("If included, the third argument in AngleBetween must be boolean true or false");
        Exit();
    }
    return angle;
}
