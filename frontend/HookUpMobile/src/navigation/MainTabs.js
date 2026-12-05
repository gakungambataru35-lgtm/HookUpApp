import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Text, View } from 'react-native';

import DiscoverScreen from '../screens/DiscoverScreen';
import MatchesScreen  from '../screens/MatchesScreen';
import ProfileScreen  from '../screens/ProfileScreen';

const Tab = createBottomTabNavigator();

const TabIcon = ({ emoji, label, focused }) => (
  <View style={{ alignItems: 'center', paddingTop: 4 }}>
    <Text style={{ fontSize: 22 }}>{emoji}</Text>
    <Text style={{ fontSize: 10, color: focused ? '#FF4458' : '#bbb', fontWeight: focused ? '700' : '400', marginTop: 2 }}>
      {label}
    </Text>
  </View>
);

const MainTabs = () => (
  <Tab.Navigator
    screenOptions={{
      headerShown: false,
      tabBarShowLabel: false,
      tabBarStyle: {
        backgroundColor: '#fff',
        borderTopColor: '#f0f0f0',
        height: 72,
        paddingBottom: 8,
        shadowColor: '#000',
        shadowOpacity: 0.07,
        shadowRadius: 10,
        elevation: 10,
      },
    }}
  >
    <Tab.Screen
      name="Discover"
      component={DiscoverScreen}
      options={{
        tabBarIcon: ({ focused }) => <TabIcon emoji="🔥" label="Discover" focused={focused} />,
      }}
    />
    <Tab.Screen
      name="Matches"
      component={MatchesScreen}
      options={{
        tabBarIcon: ({ focused }) => <TabIcon emoji="💞" label="Matches" focused={focused} />,
      }}
    />
    <Tab.Screen
      name="Profile"
      component={ProfileScreen}
      options={{
        tabBarIcon: ({ focused }) => <TabIcon emoji="👤" label="Profile" focused={focused} />,
      }}
    />
  </Tab.Navigator>
);

export default MainTabs;
