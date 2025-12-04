/* For all MAT_WINFRITH solid elements in the model, this script extracts
 * the principal stress components and determines how close the element is
 * to the Ottosen yield surface:
 *
 *   factor < 1: below yield
 *   factor > 1: above yield
 *
 *   Above yield will happen where MAT_WINFRITH's yield surface differs
 *   from Ottosen because of its hard limit R >= 0.1.
 */


Message("Starting \"ottosen_surface_factor.js\"...");

var surf_type = Window.Question("Do you want to use MC2010 Ottosen Surface?", "Yes for MC2010 Ottosen Surface; No for Ottosen Yield Surface");
if (surf_type == Window.YES) {
    var MC2010 = true;
} else {var MC2010 = false;}

var mid_mat_winfrith = 22001;
var fc = Window.GetNumber("Concrete Compressive Strength", "Enter Fcd in MPa", 34.0);
var fct = Window.GetNumber("Concrete Tensile Strength", "Enter Fctd in MPa", 1.75);

Message("Yield Surface R = "+ Math.round(1000*fct/fc)/1000)

SetCurrentModel(1);
var num_s = GetNumberOf(STATE);
SetCurrentState(num_s);

var otto_handle = CreateUbinComponent("OttosenSurfaceFactor", U_SOSH, U_SCALAR, REPLACE, LEAVE);
var yielded = new Array();          // Array to store internal eid's for elements that fall outside the Ottosen yield surface (ottosen_surf_factor > 1.0)

var num_so = GetNumberOf(SOLID);
for(var i = 1; i <= num_so; i++)
{
    var mid = GetMid(SOLID, i);
    if(mid == mid_mat_winfrith)
    {
        var sig1 = GetData(SMIN, SOLID, i);
        sig1 = sig1/1e6;
        var sig2 = GetData(SMID, SOLID, i);
        sig2 = sig2/1e6;
        var sig3 = GetData(SMAX, SOLID, i);
        sig3 = sig3/1e6;

        if (MC2010 == false) {
            var ottosen_surf_factor = GetOttosenSurfaceFactor(sig1, sig2, sig3, fc, fct);
        } else if (MC2010 == true) {
            var ottosen_surf_factor = Get_MC2010_OttosenSurfaceFactor(sig1, sig2, sig3, fc, fct);
        }
        
        if (ottosen_surf_factor > 1.0) {yielded.push(i)}
        PutUbinData(otto_handle, SOLID, i, 1, ottosen_surf_factor);
    }
}

var answer = Window.Question("Reduced Yield Force Calculation", "Do you want to determine what the minimum principle stress to yield the concrete should be?");
if (answer == Window.YES)
{
    var sig1_yield_handle = CreateUbinComponent("ReducedYieldStress", U_SOSH, U_SCALAR, REPLACE, LEAVE);
    var yield_error_handle = CreateUbinComponent("YieldForcePercentError", U_SOSH, U_SCALAR, REPLACE, LEAVE);

	// Iterator Controls
    toler = 1e-6;
    iters = 500;
    uncon = 0;      // Number of elements that could not converge to toler
    unsto = 0;      // Number of elements that could not converge, but were close enough to store anyways (error < 0.01)
    guess = 5;

    for (var eid=0; eid<yielded.length; eid++) {
        error = 1.0;
        EID = yielded[eid]

        // Get Orthogonal stresses
        var minPrin = GetData(SMIN, SOLID, EID);
        minPrin = minPrin/1e6;
        var sig1 = 0;
	    var sig2 = GetData(SMID, SOLID, EID);
        sig2 = sig2/1e6;
        var sig3 = GetData(SMAX, SOLID, EID);
        sig3 = sig3/1e6;

        // Iteratively determine yield force for correct value of R
        for (var cnt=0; cnt<= iters; cnt++){
            if (cnt==0) {
                sig1 = sig2;
            } else {
                sig1 = sig1 - guess*error;
            }
        
            if (MC2010 == false) {
                var ottosen_surf_factor = GetOttosenSurfaceFactor(sig1, sig2, sig3, fc, fct);
            } else if (MC2010 == true) {
                var ottosen_surf_factor = Get_MC2010_OttosenSurfaceFactor(sig1, sig2, sig3, fc, fct);
            }
            
            error = 1-ottosen_surf_factor;

            if (Math.abs(error) <= toler) {
                // Determine %Error between yield force and the minimum principal stress
                pError = 100*(minPrin-sig1)/sig1;

                // Store Yield force and %Error
                PutUbinData(sig1_yield_handle, SOLID, EID, 1, sig1);
                PutUbinData(yield_error_handle, SOLID, EID, 1, pError);
                break
            }
            if (cnt==iters) {
                //extEID = GetLabel(SOLID, EID);
                //Message("AHHHHHH! Can't converge for solid number " + extEID + "!");
                uncon ++
                if (Math.abs(error) <= 1e-2) {
                    // Determine %Error between yield force and the minimum principal stress
                    pError = 100*(minPrin-sig1)/sig1;

                    // Store Yield force and %Error
                    PutUbinData(sig1_yield_handle, SOLID, EID, 1, sig1);
                    PutUbinData(yield_error_handle, SOLID, EID, 1, pError);
                }
            }
        }
    }
    Message("Total elements not correctly converged = " + uncon);
    Message("Total elements stored but only reached a convergence tolerance of 1e-2 = " + unsto);
}

Message("Done.");
Exit();

function GetOttosenSurfaceFactor(sig1, sig2, sig3, fc, fct)
{
    // Concrete Strength Inputs
    var alpha = 1.16;
    var fc2c = alpha * fc;

    // Ottosen Constants
    var R = fct / fc2c;
    var gamma = -0.6123724;
    var beta = 0.5907445;
    var B = (1 + R*alpha*gamma/3 - alpha*alpha*gamma/3 - alpha/R) / (alpha*alpha*beta/3 - 3*alpha - R*alpha*beta/3);
    var A = beta*B + gamma;
    var c = (Math.sqrt(3)/R) * (1 - B*R - R*R*A/3);
    var d = (3 + 3*B - A) / Math.sqrt(3);
    var K2 = Math.cos( 3*Math.atan( 1 / Math.sqrt(3) - 2*d / (c*Math.sqrt(3)) ) );
    var K1 = c / Math.cos(1/3 * Math.acos(K2));

    // Stress Invariants
    var I1 = sig1 + sig2 + sig3;                   // 1st Stress Invariant
    var sigm = I1 / 3;                             // Mean stress
    var J2 = (1/6) * ( Math.pow(sig1 - sig2, 2) +
                       Math.pow(sig2 - sig3, 2) +
                       Math.pow(sig3 - sig1, 2) ); // 2nd Deviatoric Invariant
    var J3 = (sig1 - sigm) * (sig2 - sigm) * (sig3 - sigm);
    var cos3t = 1.5 * Math.sqrt(3) * J3 / Math.pow(J2, 1.5);

    if(cos3t >= 0)
    {
        var lamb = K1 * Math.cos( (1/3) * Math.acos(K2 * cos3t) );
    }
    else
    {
        var lamb = K1 * Math.cos( (Math.PI/3) - (1/3) * Math.acos(-K2 * cos3t) );
    }

    var ottosen_surf_factor = A * (J2 / (fc*fc)) + lamb * (Math.sqrt(J2) / fc) + B * (I1 / fc);
    return ottosen_surf_factor;
}

function Get_MC2010_OttosenSurfaceFactor(sig1, sig2, sig3, fc, fct)
{
    // Concrete Strength Inputs
    var fc2c = (1.2 - fc/1000) * fc;

    // Ottosen Constants
    var rad2 = Math.sqrt(2);
    var rad3 = Math.sqrt(3);
    var k = fct / fc;
    var f2c = fc2c/fc;
    var sigCom = -240;
    var tauCom = (185 - 180*fc/100 + 260*Math.pow((fc/100), 2) - 84*Math.pow((fc/100), 3));
    var x = sigCom/fc;
    var y = tauCom/fc;
    var h = -(rad2*x+y)/((y/rad2)-(1/3));
    var B = (rad2-3*y/(k*f2c)) / (h-9*y/(f2c-k));
    var A = (h*B-rad2)/y;
    var lambC = (1-h/(3*y))*rad3*B + rad3 + rad2/(rad3*y);
    var lambT = (2*rad3-f2c*h/(rad3*y))*B + rad3/f2c + rad2*f2c/(rad3*y);
    var lambCT = lambC/lambT;

    // Stress Invariants
    var I1 = sig1 + sig2 + sig3;                   // 1st Stress Invariant
    var sigm = I1 / 3;                             // Mean stress
    var J2 = (1/6) * ( Math.pow(sig1 - sig2, 2) +
                       Math.pow(sig2 - sig3, 2) +
                       Math.pow(sig3 - sig1, 2) ); // 2nd Deviatoric Invariant
    var J3 = (sig1 - sigm) * (sig2 - sigm) * (sig3 - sigm);
    var cos3t = 1.5 * rad3 * J3 / Math.pow(J2, 1.5);

    if(lambCT <= 0.5)
    {
        var c2 = 1.0;
        var cosT = Math.cos(Math.acos(cos3t)/3);
        var c1 = (2*cosT-1)*lambT+4*(1-cosT)*lambC;
    }
    else
    {
        var c2 = Math.cos(3*Math.atan((2*lambCT-1)/rad3));
        var c1 = lambC/Math.cos((Math.PI/3)-(1/3)*Math.acos(c2));
    }

    // Yield Surface determination from MC2010 variation of Ottosen Yield Surface
    var lamb = c1*Math.cos((1/3)*Math.acos(c2*cos3t)); 
    var ottosen_surf_factor = A*(J2/(fc*fc)) + lamb*(Math.sqrt(J2)/fc) + B*(I1/fc);
    return ottosen_surf_factor;
}

