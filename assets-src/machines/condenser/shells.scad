// Recovered parts, in mm. Each stands on Z=0, centred on its prop cell.
module bore(radius,height,n=16) { translate([0,0,-1]) cylinder(r=radius,h=height+2,$fn=n); }
module collar(r,h,t,n=16) {
 difference(){cylinder(r=r,h=h,$fn=n);bore(r-t,h,n);}
}
module rib(points,h){linear_extrude(h) polygon(points);}
module impeller(){
 // Broken sodium pump. Two vanes sheared away, inspection bolt beside each heel.
 collar(170,178,42); translate([0,0,147])collar(187,22,32);
 for(i=[0:6]) rotate(i*40){
   rib([[135,-34],[237,-28],[394,91],[382,134],[213,25],[135,18]],136-10*(i%3));
   translate([201,0,114-10*(i%3)])cylinder(r=20,h=36,$fn=6);
 }
 translate([0,0,6]) collar(302,22,19,24);
}
module lens(){
 // A prism housing with one leaf stripped out and a thin aperture lip.
 collar(220,95,34,8); translate([0,0,85])collar(205,26,34,8);
 for(i=[0:6])rotate(i*45){
  rib([[202,-64],[291,-79],[396,-10],[336,56],[192,54]],40);
  translate([0,0,34])rib([[205,-48],[277,-56],[361,-10],[314,33],[203,24]],35+11*(i%4));
 }
}
module comb(){
 // Broken diaphragm heat sink, alternating slotted ceramic fins.
 difference(){
   rib([[-380,-138],[-316,-204],[322,-204],[375,-103],[375,157],[316,206],[-380,206]],39);
   for(x=[-310,306],y=[-119,129])translate([x,y,0])bore(28,39,8);
 }
 for(i=[-4:4])translate([i*58,0,33])rotate([90,0,90])
   rib([[-181,0],[-132,132],[67,177-11*abs(i)],[161,101],[161,0]],22);
}
module astrolabe(){
 // A snapped three-spoke vernier. Teeth only on the unbroken sector.
 collar(290,46,39,28);collar(95,154,31,12);
 for(i=[0:2]) rotate(120*i) rib([[69,-37],[162,-28],[269,-65],[269,25],[70,42]],76);
 for(i=[0:13])rotate(18*i)rib([[275,-26],[346,-19],[367,5],[346,19],[275,26]],64+26*(i%3));
 translate([0,0,90])collar(124,29,39,12);
}

// Street drain with two buckled bars and one open end.
module drain(){
 difference(){cylinder(r=376,h=81,$fn=12);bore(309,81,12);}
 for(i=[-3:3]) translate([i*80,0,45])rotate([0,i==1?28:0,0]){
   span=sqrt(318*318-i*i*6400);
   translate([-18,-span,0])cube([36,span*(i==-1?1.2:2),39]);
 }
}
// Discarded film take-up with the rim torn off.
module reel(){
 collar(324,36,37,24);collar(96,150,32,12);
 for(i=[0:4]) rotate(60*i)rib([[77,-25],[303,-55],[306,61],[76,17]],67);
 translate([0,0,88])collar(147,19,66,12);
}
// Archive drawer with uneven stacks of punched plates.
module drawer(){
 difference(){translate([-328,-222,0])cube([656,444,163]);translate([-303,-200,28])cube([606,400,165]);}
 for(i=[0:4])translate([-226+i*104,-157,25])rotate([0,0,i*3-5])cube([72,306,95+(i*31)%82]);
 translate([-93,-255,53])cube([186,48,39]);
}
// Shattered ceramic power pack.
module cells(){
 rib([[-310,-174],[288,-174],[334,0],[288,174],[-310,174]],47);
 for(x=[-2:2],y=[-1,1])if(x+y!=3)translate([117*x,y*79,42]){
  h=67+((x+3)*47+31*y)%106;
  cylinder(h=h,r=53,$fn=8);translate([0,0,h-4])cylinder(h=26,r=21,$fn=6);
 }
}
// Fractured sight glasses set into a resin collector.
module tubes(){
 collar(298,53,52,10);collar(91,106,38,10);
 for(i=[0:4])rotate(60*i)translate([182,0,0]){collar(86,98+23*i,26,8);translate([0,0,75+23*i])collar(98,19,23,8);}
}
module shutter(){
 for(i=[-1:1])translate([i*205,0,0])rotate(i*9){
 difference(){translate([-91,-229,0])cube([182,458,119]);translate([-60,-185,19])cube([120,370,125]);}
 for(y=[-2:2])translate([-71,y*75,48])rotate([24,0,0])cube([142,19,66]);
 }
}
module prism(){
 for(i=[0:4])rotate(i*60){translate([198,0,0])rotate(30)cylinder(r1=131,r2=86,h=77+(i*73)%187,$fn=3);}
 collar(160,47,63,6);
}
module gauge(){
 collar(313,61,23,24);
 for(i=[0:12])rotate(i*15)translate([251,0,47])cube([94,17,28]);
 rotate(37)rib([[-348,-15],[221,-32],[368,0],[221,32],[-348,15]],76);
 collar(69,129,28,12);
}
module paper(){
 for(i=[0:3])translate([0,0,i*28])rotate(13*i)translate([-262,-211,0])cube([524,422,32]);
 translate([-214,-150,109])cube([428,31,37]);
 translate([-214,118,109])cube([428,31,37]);
}
module switchboard(){
 difference(){translate([-300,-227,0])cube([600,454,71]);translate([-269,-185,47])cube([538,370,62]);}
 for(i=[-2:2],j=[-1:1])if(i+j!=1)translate([i*99,j*110,46])cylinder(r=36,h=42+(i+3)*14,$fn=6);
}
module synapse(){
 collar(141,198,66,10);
 for(i=[0:6])rotate(i*45){
  rib([[98,-41],[293,-18],[360,-85],[376,-31],[302,31],[98,23]],64);
  translate([308,0,49])cylinder(r=41,h=30+i*12,$fn=6);
 }
}
