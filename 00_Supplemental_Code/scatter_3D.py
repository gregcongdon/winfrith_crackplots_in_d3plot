# -*- coding: utf-8 -*-
"""
Created on Thu Jul  9 15:31:35 2020

@author: Greg.Congdon
"""

import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d import Axes3D

points = []
points1 = []
points2 = []
points3 = []

"""
points1.append([ 1.3552465,1.3463269,1.3297025,1.3207403])
points1.append([0.1564716,0.2604332,0.1557641,0.2598092])
points1.append([-0.5254513,-0.5280378,-0.4314803,-0.4339384])

points2.append([1.3895149,1.2881583,1.3878854,1.2864544])
points2.append([0.1987061,0.1731311,0.2430961,0.2175247])
points2.append([-0.5012836,-0.5695627,-0.3898876,-0.4581606])

points3.append([-2.466438909,-2.5,-2.433911931,-2.400258623,-2.5,-2.400822785])
points3.append([-0.150547725,-0.1789483,-0.251502172,-0.223904322,-0.25,-0.15155068])
points3.append([-0.169561331,-0.150000006,-0.087055968,-0.105975481,-0.093888622,-0.163163243])
"""

points1.append([-2.445995327,-2.444586463,-2.456226125,-2.454824753])
points1.append([-0.251445895,-0.150904359,-0.250994974,-0.150667056])
points1.append([-0.181383301,-0.182298189,-0.074544268,-0.075410263])

points2.append([-2.429371722,-2.5,-2.400201371,-2.471449466,-2.401291338,-2.5])
points2.append([-0.251890968,-0.213565196,-0.187994698,-0.150421578,-0.252569238,-0.150000006])
points2.append([-0.191043641,-0.150000006,-0.106070771,-0.066059162,-0.188748519,-0.068735405])

points3.append([-2.466438909,-2.5,-2.433911931,-2.400258623,-2.5,-2.400822785])
points3.append([-0.150547725,-0.1789483,-0.251502172,-0.223904322,-0.25,-0.15155068])
points3.append([-0.169561331,-0.150000006,-0.087055968,-0.105975481,-0.093888622,-0.163163243])

points.append(points1)
points.append(points2)
points.append(points3)

fig1 = plt.figure(1, figsize=(10, 9))
ax1 = fig1.gca(projection='3d')
ax1.set_title('Crack Plane 1')
ax1.set_xlabel('x-axis')
ax1.set_ylabel('y-axis')
ax1.set_zlabel('z-axis')
for e in range(0, len(points[0][0])):
    mark = "$n" + str(e+1) + '$'
    ax1.scatter(points[0][0][e], points[0][1][e], points[0][2][e], s=200, marker=mark, color='b', alpha=1)
surf1 = ax1.plot_trisurf(points[0][0], points[0][1], points[0][2], color=[0,0,1,0.5])

fig2 = plt.figure(2, figsize=(10, 9))
ax2 = fig2.gca(projection='3d')
ax2.set_title('Crack Plane 2')
ax2.set_xlabel('x-axis')
ax2.set_ylabel('y-axis')
ax2.set_zlabel('z-axis')
for e in range(0, len(points[1][0])):
    mark = "$n" + str(e+1) + '$'
    ax2.scatter(points[1][0][e], points[1][1][e], points[1][2][e], s=200, marker=mark, color='b', alpha=1)
surf2 = ax2.plot_trisurf(points[1][0], points[1][1], points[1][2], color=[0,0,1,0.5])

fig3 = plt.figure(3, figsize=(10, 9))
ax3 = fig3.gca(projection='3d')
ax3.set_title('Crack Plane 3')
ax3.set_xlabel('x-axis')
ax3.set_ylabel('y-axis')
ax3.set_zlabel('z-axis')
for e in range(0, len(points[2][0])):
    mark = "$n" + str(e+1) + '$'
    ax3.scatter(points[2][0][e], points[2][1][e], points[2][2][e], s=200, marker=mark, color='b', alpha=1)
surf3 = ax3.plot_trisurf(points[2][0], points[2][1], points[2][2], color=[0,0,1,0.5])

plt.show()
