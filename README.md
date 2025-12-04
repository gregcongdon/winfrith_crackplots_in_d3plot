# Winfrith Crackplotting in D3Plot
This repository serves to house scripts to generate crackplots in D3Plot showing the orientations and thicknesses of cracks predicted by MAT_WINFRITH solid elements. 

## Existing Capabilities
The winfrith_crack_plots.js script currently has the ability to determine element crack planes and generate shell elements to represent all crack planes. In addition, these shell elements are written with thicknesses to represent the Crack Mouth Opening Displacement (CMOD). The user may also use the script to calculate the maximum smeared crack width and store the calculated results as user binary data.

## Wishlist
1. Add a GUI to toggle various options/capabilities on and off.
2. Setup workflow so that output keyword file is automatically converted to a ptf file
3. Add crack size filtering so that cracks are not plotted if they are below a particular opening width.
3. Expand tool to show other useful MAT_WINFRITH response data (crushing strain: SOX2, etc.)
4. Vectorize calculations to be done on 'chunks' of elements at a time to prevent excessive memory requirements.
